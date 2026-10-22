"""
Two-browser acceptance test for Orvix Meet against a REAL LiveKit server.

Mentor and engineer each run in their own Chrome context with Chrome's fake camera/microphone
(real WebRTC media through the SFU; the "camera" is Chrome's synthetic test pattern).

Prerequisites: the local stack (docs/engineering/LOCAL_DEVELOPMENT.md): docker compose services,
the API with ORVIX_MEET_PROVIDER=livekit, and the web app on :3000. Python Playwright, and Chrome
(set CHROME=/path/to/chrome if it is not /usr/bin/google-chrome).

Usage:
  python3 scripts/e2e/seed.py > /tmp/orvix-seed.json
  python3 scripts/e2e/meet_two_clients.py /tmp/orvix-seed.json /tmp/orvix-meet-run
"""
import json, os, sys, time, uuid, datetime, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
WEB = "http://localhost:3000"
API = "http://localhost:8080/api/v1"
UMD = str(Path(__file__).resolve().parents[2] / "orvix-web/node_modules/livekit-client/dist/livekit-client.umd.js")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def api(method, path, token, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode(); return e.code, (json.loads(t) if t else None)

def login_context(browser, who):
    """Logs in through the web app's same-origin proxy, which sets the HttpOnly session cookies."""
    ctx = browser.new_context(permissions=["camera", "microphone"], viewport={"width": 1400, "height": 900})
    u = seed[who]
    res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                           data={"email": u["email"], "password": u["password"]})
    assert res.ok, (res.status, res.text())
    assert "token" not in res.json(), "tokens must never reach the browser"
    return ctx

VIDEO_STATS = """() => Array.from(document.querySelectorAll('video')).map(v => ({
  w: v.videoWidth, h: v.videoHeight, ready: v.readyState, mirrored: v.className.includes('-scale-x-100'),
  live: !!(v.srcObject && v.srcObject.getVideoTracks().some(t => t.readyState === 'live'))
}))"""
AUDIO_STATS = """() => Array.from(document.querySelectorAll('audio')).map(a => ({
  tracks: a.srcObject ? a.srcObject.getAudioTracks().filter(t => t.readyState === 'live').length : 0, paused: a.paused
}))"""

def remote_video_playing(page):
    vids = page.evaluate(VIDEO_STATS)
    return any(v["w"] > 0 and v["ready"] >= 2 and not v["mirrored"] and v["live"] for v in vids), vids

def wait_until(fn, timeout=20):
    end = time.time() + timeout
    last = None
    while time.time() < end:
        ok, last = fn()
        if ok: return True, last
        time.sleep(0.5)
    return False, last

def join(page, session_id):
    page.goto(f"{WEB}/meet/{session_id}")
    page.get_by_role("button", name="JOIN NOW ↗").click(timeout=30000)

def book_second_session():
    start = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) + datetime.timedelta(minutes=40)
    status, sess = api("POST", f"/mentors/{seed['mentorProfileId']}/book", seed["engineer"]["token"], {
        "topic": "SYSTEM_DESIGN", "context": "Second session: locked lobby test", "bookingReference": str(uuid.uuid4()),
        "scheduledStart": start.isoformat(), "scheduledEnd": (start + datetime.timedelta(minutes=30)).isoformat(), "timezone": "UTC"})
    assert status == 200, (status, sess)
    return sess["id"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True, args=[
        "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
        "--autoplay-policy=no-user-gesture-required", "--auto-select-desktop-capture-source=Entire screen"])
    mctx, ectx = login_context(browser, "mentor"), login_context(browser, "engineer")
    mentor, engineer = mctx.new_page(), ectx.new_page()
    for name, pg in (("mentor", mentor), ("engineer", engineer)):
        pg.on("console", lambda m, n=name: m.type == "error" and print(f"  [{n} console error] {m.text[:200]}", flush=True))
    sid = seed["sessionId"]

    # ── 1. Both join; real media flows both ways ─────────────────────────────
    join(mentor, sid)
    expect(mentor.get_by_text("ORVIX MEET", exact=True)).to_be_visible(timeout=30000)
    join(engineer, sid)
    expect(engineer.get_by_text("ORVIX MEET", exact=True)).to_be_visible(timeout=30000)

    ok, vids = wait_until(lambda: remote_video_playing(mentor))
    check("mentor receives engineer's live video", ok, json.dumps(vids))
    ok, vids = wait_until(lambda: remote_video_playing(engineer))
    check("engineer receives mentor's live video", ok, json.dumps(vids))
    ok, aud = wait_until(lambda: (any(a["tracks"] > 0 for a in engineer.evaluate(AUDIO_STATS)), engineer.evaluate(AUDIO_STATS)))
    check("engineer receives mentor's live audio track", ok, json.dumps(aud))
    ok, aud = wait_until(lambda: (any(a["tracks"] > 0 for a in mentor.evaluate(AUDIO_STATS)), mentor.evaluate(AUDIO_STATS)))
    check("mentor receives engineer's live audio track", ok, json.dumps(aud))
    quality = mentor.locator("header").inner_text()
    check("connection quality comes from LiveKit (no fake RTT)", "RTT" not in quality, quality.replace("\n", " "))
    mentor.screenshot(path=str(out / "01-mentor-in-call.png"))
    engineer.screenshot(path=str(out / "01-engineer-in-call.png"))

    # Server-side presence agrees.
    st, state = api("GET", f"/sessions/{sid}/meet/state", seed["mentor"]["token"])
    check("server state reports both connected", st == 200 and all(p["connected"] for p in state["participants"]), json.dumps(state))

    # ── 1b. An unrelated (even privileged) user cannot join by changing the session id ──
    octx = login_context(browser, "admin")
    outsider = octx.new_page()
    outsider.goto(f"{WEB}/meet/{sid}")
    try:
        expect(outsider.get_by_text("Unable to Join Orvix Meet")).to_be_visible(timeout=15000)
        check("an unrelated user sees no meeting (UI)", True)
    except AssertionError as e:
        check("an unrelated user sees no meeting (UI)", False, str(e)[:150])
    st, _ = api("POST", f"/sessions/{sid}/meet/token", seed["admin"]["token"])
    check("an unrelated user gets no token (API)", st == 403, str(st))
    octx.close()

    # ── 2. Chat over the data channel ────────────────────────────────────────
    engineer.get_by_label("Toggle chat panel").click()
    engineer.get_by_label("Chat message input").fill("Hello from the engineer")
    engineer.get_by_label("Send message").click()
    mentor.get_by_label("Toggle chat panel").click()
    try:
        expect(mentor.get_by_text("Hello from the engineer").first).to_be_visible(timeout=10000); check("chat message delivered", True)
    except AssertionError as e:
        check("chat message delivered", False, str(e)[:200])
    mentor.get_by_label("Toggle chat panel").click()
    engineer.get_by_label("Toggle chat panel").click()

    # ── 3. Screen share is published to the room ─────────────────────────────
    engineer.get_by_label("Share screen").click()
    try:
        expect(mentor.get_by_text("is sharing their screen")).to_be_visible(timeout=15000)
        check("engineer's screen share reaches the mentor", True)
        mentor.screenshot(path=str(out / "02-mentor-sees-screen-share.png"))
        engineer.get_by_role("button", name="Stop Sharing").click()
    except AssertionError as e:
        check("engineer's screen share reaches the mentor", False, "headless screen capture may be unavailable: " + str(e)[:150])

    # ── 4. Host mute is enforced by the media server, and can be lifted ──────
    mentor.get_by_label("Toggle people panel").click()
    mentor.get_by_role("button", name="🎙 Mute").click()
    try:
        expect(engineer.get_by_label("Microphone turned off by the host")).to_be_visible(timeout=10000)
        check("host mute revokes the engineer's microphone (server permission)", True)
    except AssertionError as e:
        check("host mute revokes the engineer's microphone (server permission)", False, str(e)[:200])
    engineer.screenshot(path=str(out / "03-engineer-muted-by-host.png"))
    mentor.get_by_role("button", name="🎙 Allow mic").click(timeout=15000)
    try:
        expect(engineer.get_by_label("Microphone turned off by the host")).to_be_hidden(timeout=10000)
        check("host can allow the microphone again", True)
    except AssertionError as e:
        check("host can allow the microphone again", False, str(e)[:200])

    # ── 5. Removal disconnects, and neither a fresh nor a stale token gets back in ──
    st, stale = api("POST", f"/sessions/{sid}/meet/token", seed["engineer"]["token"])  # issued BEFORE removal
    check("engineer holds a valid token before removal", st == 200 and stale.get("token"), str(st))
    mentor.get_by_role("button", name="🚫 Remove").click()
    try:
        expect(engineer.get_by_role("heading", name="REMOVED FROM MEETING")).to_be_visible(timeout=15000)
        check("removed engineer is disconnected by the server", True)
    except AssertionError as e:
        check("removed engineer is disconnected by the server", False, str(e)[:200])
    engineer.screenshot(path=str(out / "04-engineer-removed.png"))
    st, body = api("POST", f"/sessions/{sid}/meet/token", seed["engineer"]["token"])
    check("removed engineer cannot get a new token", st == 403, f"{st} {body}")

    PROBE = """async ([url, token]) => {
        const room = new LivekitClient.Room();
        try { await room.connect(url, token); } catch (e) { return 'refused: ' + (e && e.message || e); }
        await new Promise(r => setTimeout(r, 5000));
        const s = room.state; await room.disconnect();
        return s === 'connected' ? 'CONNECTED' : 'evicted after connect (' + s + ')';
    }"""
    probe = ectx.new_page()
    probe.goto(f"{WEB}/login")  # same origin as the app
    probe.add_script_tag(path=UMD)
    # Control: a token that should work (a fresh one for the mentor) really connects from this probe.
    st, fresh = api("POST", f"/sessions/{sid}/meet/token", seed["mentor"]["token"])
    control = probe.evaluate(PROBE, [fresh["serverUrl"], fresh["token"]])
    check("probe control: a valid token connects", control == "CONNECTED", control)
    verdict = probe.evaluate(PROBE, [stale["serverUrl"], stale["token"]])
    check("stale pre-removal token cannot rejoin the room", verdict != "CONNECTED", verdict)
    probe.close()

    # ── 6. Locked lobby: engineer waits, host admits, then host ends for everyone ──
    sid2 = book_second_session()
    join(mentor, sid2)
    expect(mentor.get_by_text("ORVIX MEET", exact=True)).to_be_visible(timeout=30000)
    mentor.get_by_label("Toggle people panel").click()
    mentor.get_by_role("button", name="Lock").click()
    time.sleep(1)
    join(engineer, sid2)
    try:
        expect(engineer.get_by_text("Waiting for your mentor…")).to_be_visible(timeout=15000)
        check("locked meeting puts the engineer in the waiting room", True)
    except AssertionError as e:
        check("locked meeting puts the engineer in the waiting room", False, str(e)[:200])
    engineer.screenshot(path=str(out / "05-engineer-waiting.png"))
    try:
        mentor.get_by_role("button", name="Admit").click(timeout=15000)
        check("host sees the waiting engineer and admits them", True)
    except Exception as e:
        check("host sees the waiting engineer and admits them", False, str(e)[:200])
    ok, vids = wait_until(lambda: remote_video_playing(engineer), timeout=25)
    check("admitted engineer joins with live media", ok, json.dumps(vids))
    mentor.screenshot(path=str(out / "06-mentor-after-admit.png"))

    mentor.get_by_label("Leave meeting").click()
    mentor.get_by_role("button", name="End Meeting").click()
    try:
        expect(engineer.get_by_role("heading", name="MEETING ENDED")).to_be_visible(timeout=15000)
        check("ending the meeting disconnects the engineer", True)
    except AssertionError as e:
        check("ending the meeting disconnects the engineer", False, str(e)[:200])
    # The client announces the end before calling the API (so the notice arrives before the room is
    # deleted); wait for the server-side state rather than racing it.
    ok_status, last = wait_until(lambda: (lambda r: (r[0] == 200 and r[1].get("status") == "COMPLETED", r))(
        api("GET", f"/sessions/{sid2}", seed["engineer"]["token"])), timeout=10)
    check("session is COMPLETED after end", ok_status, str(last[1].get("status") if last and last[1] else last))
    st, body = api("POST", f"/sessions/{sid2}/meet/token", seed["mentor"]["token"])
    check("no tokens after the meeting ended", st == 400, f"{st} {body}")
    engineer.screenshot(path=str(out / "07-engineer-meeting-ended.png"))
    browser.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f"\n{passed}/{len(results)} checks passed")
json.dump([{"check": n, "pass": ok, "detail": d} for n, ok, d in results], open(out / "results.json", "w"), indent=2)
sys.exit(0 if passed == len(results) else 1)
