"""Paid mentor sessions in real browsers, against scripts/e2e/fake_paystack.py (see billing_ui.py for setup).

The mentor adds a payout account and a price; an engineer books, pays on the (fake) Paystack checkout
and returns to a confirmed session; an administrator cancels it and the engineer is refunded.

Usage: python3 scripts/e2e/paid_session_ui.py <seed.json> <out_dir> [fake_paystack_port]
"""
import datetime, json, os, sys, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
FAKE = f"http://127.0.0.1:{sys.argv[3] if len(sys.argv) > 3 else 18099}"
SECRET = os.environ.get("PAYSTACK_SECRET_KEY", "sk_test_orvix_local_fake_secret")
WEB = "http://localhost:3000"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def login(browser, who, width=1280):
    ctx = browser.new_context(viewport={"width": width, "height": 900})
    res = ctx.request.post(f"{WEB}/api/backend/auth/login", headers={"Origin": WEB},
                           data={"email": seed[who]["email"], "password": seed[who]["password"]})
    assert res.ok, res.status
    return ctx


def fake_refunds():
    req = urllib.request.Request(FAKE + "/_refunds", headers={"Authorization": "Bearer " + SECRET})
    return json.loads(urllib.request.urlopen(req).read())["data"]


mentor_id = seed["mentorProfileId"]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)

    # Mentor: payout account, then a price.
    m = login(browser, "mentor").new_page()
    m.goto(f"{WEB}/mentor/scheduling")
    expect(m.get_by_text("Payouts", exact=True)).to_be_visible(timeout=15000)
    m.get_by_label("Bank").click()
    m.get_by_role("option", name="Guaranty Trust Bank").click()
    m.get_by_label("Account number").fill("0123456789")
    m.get_by_role("button", name="Verify and save").click()
    expect(m.get_by_text("BOLA ADEYEMI")).to_be_visible(timeout=15000)
    check("payout account verified with the bank name", m.get_by_text("ending 6789").count() == 1)
    m.get_by_label("Price per session (₦)").fill("15000")
    check("mentor sees their 80% share", m.get_by_text("You receive ₦12,000 per session.").count() == 1)
    m.get_by_role("button", name="Save changes").click()
    expect(m.get_by_text("Your mentor profile and scheduling are saved.")).to_be_visible(timeout=15000)
    m.screenshot(path=str(out / "mentor-hub-paid.png"), full_page=True)

    # Engineer: sees the price, books, pays, returns confirmed.
    e = login(browser, "engineer").new_page()
    e.goto(f"{WEB}/mentors/{mentor_id}")
    expect(e.get_by_text("₦15,000 per session")).to_be_visible(timeout=15000)
    check("mentor page shows the price", True)
    e.goto(f"{WEB}/mentors/{mentor_id}/book")
    e.get_by_role("button", name="Continue to scheduling").click()
    when = (datetime.datetime.now() + datetime.timedelta(days=5)).replace(hour=10, minute=0, second=0, microsecond=0)
    e.get_by_label("When is your session?").fill(when.strftime("%Y-%m-%dT%H:%M"))
    check("booking explains the payment and refund", e.get_by_text("This session costs ₦15,000.").count() == 1)
    e.get_by_role("button", name="Continue to payment").click()
    e.wait_for_url("**/sessions/payment-return?**", timeout=20000)
    expect(e.get_by_text("Your session is booked")).to_be_visible(timeout=20000)
    check("paying confirms the session", True)
    e.goto(f"{WEB}/sessions")
    expect(e.get_by_text("Paid ₦15,000")).to_be_visible(timeout=15000)
    check("sessions list shows it paid", True)
    e.screenshot(path=str(out / "sessions-paid.png"), full_page=True)

    # Admin cancels: refunded in full.
    a = login(browser, "admin").new_page()
    a.goto(f"{WEB}/admin/sessions")
    row = a.get_by_role("row").filter(has_text="₦15,000 paid")
    expect(row).to_be_visible(timeout=15000)
    row.get_by_role("button", name="Cancel").click()
    dialog = a.get_by_role("dialog")
    check("the cancel dialog says the engineer is refunded", dialog.get_by_text("refunded in full").count() == 1)
    dialog.get_by_label("Reason").fill("E2E: mentor unavailable")
    dialog.get_by_role("button", name="Cancel session").click()
    expect(a.get_by_text("Session cancelled.")).to_be_visible(timeout=15000)
    a.get_by_role("tab", name="Cancelled").click()
    expect(a.get_by_text("₦15,000 refunded").first).to_be_visible(timeout=15000)
    check("admin sees the refund", True)
    check("Paystack received the refund", len(fake_refunds()) >= 1)
    a.screenshot(path=str(out / "admin-sessions-refunded.png"))
    browser.close()

print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
