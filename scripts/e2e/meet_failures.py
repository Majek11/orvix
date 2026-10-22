"""Orvix Meet failure handling in a real browser against the local stack.

1. Camera/microphone permission denied: the lobby says so and still lets you join to listen.
2. Media server unreachable at join time: an honest error, the lobby stays, nothing pretends to connect.
3. A removed participant reloading the page cannot get back in.
4. The meeting ends while a participant is away: they see that it ended and cannot rejoin.

Step 2 stops and restarts the local LiveKit container (LIVEKIT_CONTAINER, default orvix-livekit).
Usage: python3 scripts/e2e/meet_failures.py <seed.json> <out_dir>
"""
import json, os, subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
WEB, API = "http://localhost:3000", "http://localhost:8080/api/v1"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
LIVEKIT = os.environ.get("LIVEKIT_CONTAINER", "orvix-livekit")
sid = seed["sessionId"]
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def api(method, path, token):
    req = urllib.request.Request(API + path, method=method, headers={"Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code


def login(browser, who, **ctx_args):
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, **ctx_args)
    res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                           data={"email": seed[who]["email"], "password": seed[who]["password"]})
    assert res.ok, res.status
    return ctx


with sync_playwright() as p:
    # 1. No camera/mic permission (no fake-UI flag, permissions not granted).
    denied_browser = p.chromium.launch(executable_path=CHROME, headless=True, args=["--use-fake-device-for-media-stream"])
    page = login(denied_browser, "engineer", permissions=[]).new_page()
    page.context.grant_permissions([])  # explicit: nothing granted
    page.goto(f"{WEB}/meet/{sid}")
    try:
        expect(page.get_by_role("status").filter(has_text="permission was denied")).to_be_visible(timeout=20000)
        expect(page.get_by_role("button", name="JOIN NOW ↗")).to_be_enabled()
        check("permission denied: honest message, can still join to listen", True)
    except AssertionError as e:
        check("permission denied: honest message, can still join to listen", False, str(e)[:150])
    page.screenshot(path=str(out / "01-permission-denied.png"), full_page=True)
    denied_browser.close()

    browser = p.chromium.launch(executable_path=CHROME, headless=True, args=[
        "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])

    # 2. Media server down at join time.
    eng = login(browser, "engineer", permissions=["camera", "microphone"]).new_page()
    eng.goto(f"{WEB}/meet/{sid}")
    expect(eng.get_by_role("button", name="JOIN NOW ↗")).to_be_visible(timeout=20000)
    subprocess.run(["docker", "stop", LIVEKIT], check=True, stdout=subprocess.DEVNULL)
    try:
        eng.get_by_role("button", name="JOIN NOW ↗").click()
        expect(eng.get_by_text("could not be reached").first).to_be_visible(timeout=20000)
        connected_ui = eng.get_by_text("ORVIX MEET", exact=True).count() > 0
        check("media server down: honest error and no fake connected meeting", not connected_ui)
    except AssertionError as e:
        check("media server down: honest error and no fake connected meeting", False, str(e)[:150])
    eng.screenshot(path=str(out / "02-livekit-down.png"), full_page=True)
    subprocess.run(["docker", "start", LIVEKIT], check=True, stdout=subprocess.DEVNULL)
    time.sleep(3)
    try:
        eng.get_by_role("button", name="JOIN NOW ↗").click()
        expect(eng.get_by_text("ORVIX MEET", exact=True)).to_be_visible(timeout=30000)
        check("after the media server recovers, joining works without reloading", True)
    except AssertionError as e:
        check("after the media server recovers, joining works without reloading", False, str(e)[:150])

    # 3. Removed participant reloads.
    me = json.loads(urllib.request.urlopen(urllib.request.Request(f"{API}/sessions/{sid}/meet",
                    headers={"Authorization": "Bearer " + seed["engineer"]["token"]})).read())
    st = api("POST", f"/sessions/{sid}/meet/remove/{me['participantIdentity']}", seed["mentor"]["token"])
    try:
        expect(eng.get_by_role("heading", name="REMOVED FROM MEETING")).to_be_visible(timeout=20000)
        eng.reload()
        expect(eng.get_by_text("You can't rejoin this meeting")).to_be_visible(timeout=20000)
        check("removed participant who reloads cannot get back in", True)
    except AssertionError as e:
        check("removed participant who reloads cannot get back in", False, str(e)[:150])
    eng.screenshot(path=str(out / "03-removed-reload.png"), full_page=True)

    # 4. Meeting ends while the engineer is away (a second booking with the same, approved mentor).
    import datetime, uuid
    start = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) + datetime.timedelta(hours=3)
    req = urllib.request.Request(f"{API}/mentors/{seed['mentorProfileId']}/book", method="POST",
                                 data=json.dumps({"topic": "SYSTEM_DESIGN", "context": "second", "bookingReference": str(uuid.uuid4()),
                                                  "scheduledStart": start.isoformat(),
                                                  "scheduledEnd": (start + datetime.timedelta(minutes=30)).isoformat(),
                                                  "timezone": "UTC"}).encode(),
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + seed["engineer"]["token"]})
    sid2 = json.loads(urllib.request.urlopen(req).read())["id"]
    api("POST", f"/sessions/{sid2}/meet/token", seed["mentor"]["token"])   # mentor opened the room
    st = api("POST", f"/sessions/{sid2}/meet/end", seed["mentor"]["token"])
    eng.goto(f"{WEB}/meet/{sid2}")
    try:
        expect(eng.get_by_text("This session has ended")).to_be_visible(timeout=20000)
        check("meeting ended while away: told it ended, no way to join", eng.get_by_role("button", name="JOIN NOW ↗").count() == 0)
    except AssertionError as e:
        check("meeting ended while away: told it ended, no way to join", False, str(e)[:150])
    eng.screenshot(path=str(out / "04-ended-while-away.png"), full_page=True)
    browser.close()

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
