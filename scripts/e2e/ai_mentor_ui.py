"""AI mentor in a real browser (production web build + local API with ORVIX_MENTOR_PROVIDER=mock):
the workspace mentor panel opens a session, answers a message, escalates hints to 3 and stops, and
shows the monthly reply count; the incident page's mentor answers through the incident endpoint.

Usage: python3 scripts/e2e/ai_mentor_ui.py <seed.json> <out_dir>
"""
import json, os, sys, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
WEB, API = "http://localhost:3000", "http://localhost:8080/api/v1"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def call(method, path, token, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        return e.code, None


eng = seed["engineer"]
# The engineer needs an active assignment for the workspace (enrolling twice answers 409; that's fine).
call("POST", "/journey/companies/00000000-0000-0000-0000-000000000001/enroll", eng["token"])

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)
    for width, label in ((1280, "desktop"), (390, "phone")):
        ctx = browser.new_context(viewport={"width": width, "height": 900})
        res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                               data={"email": eng["email"], "password": eng["password"]})
        assert res.ok, res.status
        page = ctx.new_page()
        page.goto(f"{WEB}/journey/workspace")
        page.get_by_role("tab", name="Mentor").click()
        panel = page.locator("text=AI mentor").first
        expect(panel).to_be_visible(timeout=20000)
        if label == "desktop":
            greeting = page.get_by_text("Question", exact=True).first
            expect(greeting).to_be_visible(timeout=20000)
            check("panel opens a session with a mentor greeting", True)
            check("no 'not AI' copy remains", page.get_by_text("aren't AI").count() == 0)

            page.get_by_label("Message to the mentor").fill("How should I handle payment provider retries?")
            page.get_by_role("button", name="Send").click()
            expect(page.get_by_text("failures").first).to_be_visible(timeout=20000)
            check("a message gets a mentor reply", True)

            for level in (1, 2, 3):
                page.get_by_role("button", name=f"Hint {level} of 3").click()
                expect(page.get_by_text(f"Hint {level}", exact=True).first).to_be_visible(timeout=20000)
            check("hints escalate 1 -> 3", True)
            check("hint button stops at 3", page.get_by_role("button", name="No hints left").is_disabled())
            expect(page.get_by_text("replies left this month")).to_be_visible()
            check("monthly reply count is shown", True, page.get_by_text("replies left this month").inner_text())
        overflow = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
        check(f"no horizontal scroll ({label})", not overflow)
        page.screenshot(path=str(out / f"ai-mentor-{label}.png"), full_page=False)
        ctx.close()

    # Incident mentor
    status, incident = call("POST", "/incidents/start/80000000-0000-0000-0000-000000000001", eng["token"])
    if incident is None:
        _, incidents = call("GET", "/incidents", eng["token"])
        incident = incidents[0]
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                     data={"email": eng["email"], "password": eng["password"]})
    page = ctx.new_page()
    page.goto(f"{WEB}/incidents/{incident['id']}")
    page.get_by_label("Ask the mentor").fill("Latency spiked at 14:02. Where should I look first?")
    page.get_by_label("Ask the mentor").press("Enter")
    page.wait_for_timeout(500)
    expect(page.get_by_text("Thinking")).to_have_count(0, timeout=20000)
    errors = page.get_by_text("couldn't answer").count()
    mentor_replies = page.locator("text=Mentor").count()
    check("incident mentor answers", errors == 0 and mentor_replies >= 2, f"mentor labels: {mentor_replies}")
    page.screenshot(path=str(out / "ai-mentor-incident.png"))
    browser.close()

print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
