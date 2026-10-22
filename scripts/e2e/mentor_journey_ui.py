"""Mentor journey in real browsers (production web build + local API):
create a mentor profile -> it shows "Pending review" and is not discoverable -> an admin approves it
on /admin/mentors -> engineers can find and book it through the UI.

Usage: python3 scripts/e2e/mentor_journey_ui.py <seed.json> <out_dir>
(The seed provides a verified engineer and an admin; a fresh mentor is created here.)
"""
import datetime, json, os, re, sys, time, uuid, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
WEB, API = "http://localhost:3000", "http://localhost:8080/api/v1"
MAILPIT = os.environ.get("MAILPIT_URL", "http://localhost:8025") + "/api/v1"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def verify(email):
    end = time.time() + 20
    while time.time() < end:
        with urllib.request.urlopen(f"{MAILPIT}/search?query=to:{email}") as r:
            for m in json.loads(r.read()).get("messages", []):
                with urllib.request.urlopen(f"{MAILPIT}/message/{m['ID']}") as rr:
                    found = re.search(r"/verify-email/([A-Za-z0-9_-]+)", json.loads(rr.read())["Text"])
                if found:
                    return call("POST", f"/auth/verify-email/{found.group(1)}")[0]
        time.sleep(0.5)


def browser_login(browser, email, password):
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB}, data={"email": email, "password": password})
    assert res.ok, res.status
    return ctx


# A fresh mentor sets up a profile (API, as the mentor hub form would).
RUN = uuid.uuid4().hex[:6]
LAST = "Mentor" + RUN   # unique per run: earlier runs leave approved mentors in the same database
NAME = f"Maya {LAST}"
pw = "Mentor-Passw0rd-" + RUN
email = f"newmentor-{uuid.uuid4().hex[:8]}@orvix.local"
call("POST", "/auth/signup", {"email": email, "password": pw, "firstName": "Maya", "lastName": LAST})
verify(email)
_, login = call("POST", "/auth/login", {"email": email, "password": pw})
mtok = login["token"]
_, prof = call("GET", "/mentors/me", token=mtok)
call("PUT", "/mentors/me", {"headline": "Principal Engineer", "bio": "Resilience", "company": "Orvix", "role": "Principal",
                             "yearsExperience": 12, "isPublished": True, "topics": ["SYSTEM_DESIGN"]}, mtok)
call("POST", "/mentors/me/scheduling/connect", {"calendlyUrl": "https://calendly.com/maya/30"}, mtok)
pid = prof["id"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)

    mentor = browser_login(browser, email, pw).new_page()
    mentor.goto(f"{WEB}/mentor/scheduling")
    try:
        expect(mentor.get_by_text("Pending review").first).to_be_visible(timeout=15000)
        check("mentor hub shows the server's PENDING status", True)
    except AssertionError as e:
        check("mentor hub shows the server's PENDING status", False, str(e)[:120])
    mentor.screenshot(path=str(out / "01-mentor-pending.png"), full_page=True)

    eng = browser_login(browser, seed["engineer"]["email"], seed["engineer"]["password"]).new_page()
    eng.goto(f"{WEB}/mentors")
    eng.wait_for_load_state("networkidle")
    check("pending mentor is not listed for engineers", eng.get_by_text(NAME).count() == 0)
    eng.goto(f"{WEB}/mentors/{pid}/book")
    eng.wait_for_load_state("networkidle")
    check("pending mentor cannot be booked (page)", eng.get_by_text("Booking unavailable").count() > 0)

    admin = browser_login(browser, seed["admin"]["email"], seed["admin"]["password"]).new_page()
    admin.goto(f"{WEB}/admin/mentors")
    card = admin.locator("[data-slot='card']", has_text=NAME)
    try:
        expect(card).to_be_visible(timeout=15000)
        admin.screenshot(path=str(out / "02-admin-pending-queue.png"), full_page=True)
        card.get_by_role("button", name="Approve").click()
        expect(card).to_be_hidden(timeout=15000)
        check("admin approves the profile on /admin/mentors", True)
    except Exception as e:
        check("admin approves the profile on /admin/mentors", False, str(e)[:150])

    eng.goto(f"{WEB}/mentors")
    try:
        expect(eng.get_by_text(NAME).first).to_be_visible(timeout=15000)
        check("approved mentor is discoverable", True)
    except AssertionError as e:
        check("approved mentor is discoverable", False, str(e)[:120])

    eng.goto(f"{WEB}/mentors/{pid}/book")
    eng.get_by_role("button", name="Continue to scheduling").click()
    when = (datetime.datetime.now() + datetime.timedelta(days=5)).replace(hour=10, minute=0, second=0, microsecond=0)
    eng.get_by_label("When is your session?").fill(when.strftime("%Y-%m-%dT%H:%M"))
    eng.get_by_role("button", name="Confirm session").click()
    try:
        eng.wait_for_url("**/sessions?confirmed=true", timeout=15000)
        check("engineer books the approved mentor through the UI", True)
    except Exception as e:
        check("engineer books the approved mentor through the UI", False, str(e)[:120])
    eng.screenshot(path=str(out / "03-engineer-booked.png"), full_page=True)

    nonadmin = browser_login(browser, seed["engineer"]["email"], seed["engineer"]["password"]).new_page()
    nonadmin.goto(f"{WEB}/admin/mentors")
    try:
        expect(nonadmin.get_by_text("Administrators only")).to_be_visible(timeout=15000)
        check("non-admins see the approvals page refused by the API", True)
    except AssertionError as e:
        check("non-admins see the approvals page refused by the API", False, str(e)[:120])
    browser.close()

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
