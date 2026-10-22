"""Admin integration status in a real browser (production web build + local API + local services).

Checks the page an administrator uses after plugging in credentials: it lists the API's and the web
app's integrations, runs real checks (SMTP via Mailpit, LiveKit), sends a test email, never shows
secret values, and is refused to non-admins. When SENTRY_STUB_LOG points at the envelope log of a
local Sentry stand-in, it also checks that browser error reports arrive and are scrubbed.

Usage: python3 scripts/e2e/integrations_ui.py <seed.json> <out_dir>
"""
import json, os, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
WEB = "http://localhost:3000"
MAILPIT = os.environ.get("MAILPIT_URL", "http://localhost:8025") + "/api/v1"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
STUB_LOG = os.environ.get("SENTRY_STUB_LOG")
# Values that exist in the local stack's configuration and must never appear on the page.
SECRETS = ["local-bff-shared-secret-for-dev-only", "orvix-local-dev-secret-change-me-0123456789", "orvixpassword", "localkey"]
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def login(browser, who):
    ctx = browser.new_context(viewport={"width": 1280, "height": 1000})
    res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                           data={"email": seed[who]["email"], "password": seed[who]["password"]})
    assert res.ok, res.status
    return ctx


def card(page, key):
    return page.locator(f"[data-integration='{key}']")


def state_of(page, key):
    return card(page, key).locator("[data-state]").first.get_attribute("data-state")


def stub_text():
    try:
        return Path(STUB_LOG).read_text(errors="replace")
    except OSError:
        return ""


def wait_for_stub(marker, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        for chunk in stub_text().split("\n----\n"):
            if marker in chunk:
                return chunk
        time.sleep(0.5)
    return None


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)
    page = login(browser, "admin").new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "Content Security Policy" in m.text else None)
    page.goto(f"{WEB}/admin/integrations")
    try:
        expect(card(page, "web_hsts")).to_be_visible(timeout=20000)
        keys = page.locator("[data-integration]").evaluate_all("els => els.map(e => e.dataset.integration)")
        check("page lists the API's and the web app's integrations", len(keys) == 14 and "email" in keys and "web_meet_csp" in keys, str(keys))
    except AssertionError as e:
        check("page lists the API's and the web app's integrations", False, str(e)[:150])
    page.screenshot(path=str(out / "01-integrations.png"), full_page=True)

    html = page.content()
    leaked = [s for s in SECRETS if s in html]
    check("no secret values on the page", not leaked, str(leaked))

    card(page, "email").get_by_role("button", name="Run live check").click()
    try:
        expect(card(page, "email").locator("[data-state='OK']")).to_be_visible(timeout=20000)
        check("SMTP live check passes against the real SMTP server", True)
    except AssertionError as e:
        check("SMTP live check passes against the real SMTP server", False, card(page, "email").inner_text()[:200])

    card(page, "meet").get_by_role("button", name="Run live check").click()
    try:
        expect(card(page, "meet").locator("[data-state='OK']")).to_be_visible(timeout=20000)
        check("LiveKit live check passes against the real LiveKit server", True)
    except AssertionError:
        check("LiveKit live check passes against the real LiveKit server", False, card(page, "meet").inner_text()[:200])

    card(page, "email").get_by_role("button", name="Send test email to me").click()
    expect(card(page, "email").get_by_text("accepted a test email")).to_be_visible(timeout=20000)
    with urllib.request.urlopen(f"{MAILPIT}/search?query=to:{seed['admin']['email']}%20subject:%22Orvix%20test%20email%22") as r:
        found = json.loads(r.read()).get("messages", [])
    check("test email reaches the admin's own inbox (Mailpit)", len(found) >= 1)

    check("the web app's CSP allows the configured LiveKit server", state_of(page, "web_meet_csp") == "CONFIGURED",
          card(page, "web_meet_csp").inner_text()[:200])

    if STUB_LOG:
        card(page, "web_error_monitoring").get_by_role("button", name="Send test event").click()
        expect(card(page, "web_error_monitoring").get_by_text("Sent test event")).to_be_visible(timeout=20000)
        check("browser test event reaches Sentry (stand-in), allowed by the CSP",
              wait_for_stub("test event from the web app") is not None and not errors, str(errors)[:200])

        # A crash on a page whose URL carries a bearer token: the report must not contain it.
        page.goto(f"{WEB}/verify-email/SECRETTOKEN123?token=QUERYSECRET")
        page.wait_for_load_state("networkidle")
        page.evaluate("setTimeout(() => { throw new Error('boom for maya@example.com at /reset-password/RESETSECRET') })")
        chunk = wait_for_stub("boom for")
        clean = chunk is not None and not any(s in chunk for s in ["SECRETTOKEN123", "QUERYSECRET", "RESETSECRET", "maya@example.com"])
        check("browser error reports arrive scrubbed of tokens and emails", clean, (chunk or "no event")[:300])
    else:
        print("SKIP Sentry checks (set SENTRY_STUB_LOG to the stand-in's envelope log)")

    eng = login(browser, "engineer").new_page()
    eng.goto(f"{WEB}/admin/integrations")
    try:
        expect(eng.get_by_text("Administrators only")).to_be_visible(timeout=15000)
        res = eng.context.request.get(f"{WEB}/api/ops/web-status")
        check("non-admins are refused (page and web-status route)", res.status == 403, f"web-status HTTP {res.status}")
    except AssertionError as e:
        check("non-admins are refused (page and web-status route)", False, str(e)[:120])
    browser.close()

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
