"""Admin console in real browsers (production web build + local API):
an admin sees the Administration nav and the overview; finds an engineer, suspends them (their
session dies and sign-in is refused), reinstates them; the audit log shows it. An engineer sees no
admin nav and is refused on /admin.

Usage: python3 scripts/e2e/admin_console_ui.py <seed.json> <out_dir>
(The seed provides a verified engineer and an admin.)
"""
import json, sys, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
WEB, API = "http://localhost:3000", "http://localhost:8080/api/v1"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def call(method, path, token=None, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode(); return e.code, (json.loads(t) if t else None)


def browser_login(browser, who, width=1280):
    ctx = browser.new_context(viewport={"width": width, "height": 900})
    res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                           data={"email": seed[who]["email"], "password": seed[who]["password"]})
    assert res.ok, res.status
    return ctx


eng, admin = seed["engineer"], seed["admin"]
_, eng_login = call("POST", "/auth/login", body={"email": eng["email"], "password": eng["password"]})
eng_token = eng_login["token"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)

    # Engineer: no admin nav, refused on /admin.
    page = browser_login(browser, "engineer").new_page()
    page.goto(f"{WEB}/today")
    page.wait_for_load_state("networkidle")
    check("engineer sees no Administration section", page.get_by_role("button", name="Administration").count() == 0)
    page.goto(f"{WEB}/admin")
    expect(page.get_by_text("Administrators only")).to_be_visible(timeout=15000)
    check("engineer is refused on /admin", True)
    page.context.close()

    # Admin: overview.
    page = browser_login(browser, "admin").new_page()
    page.goto(f"{WEB}/admin")
    expect(page.get_by_text("Accounts", exact=True)).to_be_visible(timeout=15000)
    check("admin sees the Administration section", page.get_by_role("button", name="Administration").count() == 1)
    check("overview shows the AI mentor tiles", page.get_by_text("Model cost").count() == 1)
    page.screenshot(path=str(out / "admin-overview.png"), full_page=True)

    # Users: search -> detail -> suspend.
    page.goto(f"{WEB}/admin/users")
    page.get_by_label("Search users").fill(eng["email"])
    row = page.get_by_role("link", name=eng["email"])
    expect(row).to_be_visible(timeout=15000)
    check("search finds the engineer", True)
    page.screenshot(path=str(out / "admin-users.png"))
    row.click()
    expect(page.get_by_text("Last signed in")).to_be_visible(timeout=15000)
    page.get_by_role("button", name="Suspend account").click()
    dialog = page.get_by_role("dialog")
    check("suspend needs a reason", dialog.get_by_role("button", name="Suspend account").is_disabled())
    dialog.get_by_label("Reason").fill("E2E check: spam reports")
    dialog.get_by_role("button", name="Suspend account").click()
    expect(page.get_by_text("Account suspended and signed out everywhere.")).to_be_visible(timeout=15000)
    check("suspension is shown on the account", page.get_by_text("E2E check: spam reports").count() >= 1)
    page.screenshot(path=str(out / "admin-user-suspended.png"), full_page=True)

    status, _ = call("GET", "/auth/me", eng_token)
    check("the engineer's existing session stops working", status == 401, f"HTTP {status}")
    status, body = call("POST", "/auth/login", body={"email": eng["email"], "password": eng["password"]})
    check("the engineer can't sign in", status == 403 and body.get("code") == "ACCOUNT_SUSPENDED", f"HTTP {status}")

    page.get_by_role("button", name="Reinstate account").click()
    page.get_by_role("dialog").get_by_role("button", name="Reinstate account").click()
    expect(page.get_by_text("Account reinstated.")).to_be_visible(timeout=15000)
    status, _ = call("POST", "/auth/login", body={"email": eng["email"], "password": eng["password"]})
    check("the engineer can sign in again", status == 200, f"HTTP {status}")

    # Audit log.
    page.goto(f"{WEB}/admin/audit")
    expect(page.get_by_text("User Suspended").first).to_be_visible(timeout=15000)
    check("audit log shows the suspension and reinstatement", page.get_by_text("User Reinstated").count() >= 1)
    page.screenshot(path=str(out / "admin-audit.png"))

    page.goto(f"{WEB}/admin/sessions")
    expect(page.get_by_role("tab", name="Upcoming")).to_be_visible(timeout=15000)
    check("sessions page loads", True)

    # Phone width: no horizontal page scroll on any admin page.
    phone = browser_login(browser, "admin", width=390).new_page()
    for path in ("/admin", "/admin/users", "/admin/audit", "/admin/sessions"):
        phone.goto(WEB + path)
        phone.wait_for_load_state("networkidle")
        overflow = phone.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
        check(f"no horizontal scroll at 390px: {path}", not overflow)
    phone.screenshot(path=str(out / "admin-phone-sessions.png"))
    phone.goto(WEB + "/admin/users")
    phone.wait_for_load_state("networkidle")
    phone.screenshot(path=str(out / "admin-phone-users.png"))
    browser.close()

print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
