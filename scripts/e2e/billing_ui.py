"""Paying for Pro in a real browser, against scripts/e2e/fake_paystack.py.

The API must run with ORVIX_BILLING_PROVIDER=paystack, the fake's secret key and base URL, plan codes
set, and ORVIX_PAID_PLANS_START in the past (Free limits enforced).

Usage: python3 scripts/e2e/billing_ui.py <seed.json> <out_dir>
"""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

seed = json.load(open(sys.argv[1]))
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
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


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)

    page = login(browser, "engineer").new_page()
    page.goto(f"{WEB}/billing")
    expect(page.get_by_role("button", name="Upgrade to Pro")).to_be_visible(timeout=15000)
    check("Free plan is marked as the current plan", page.get_by_text("Your plan", exact=True).count() == 1)
    check("Pro shows the naira price", page.get_by_text("₦10,000 / month").count() == 1)
    page.get_by_role("tab", name="Pay in USD").click()
    check("switching currency shows the dollar price", page.get_by_text("$10 / month").count() == 1)
    page.get_by_role("tab", name="Pay in NGN").click()
    page.screenshot(path=str(out / "billing-free.png"), full_page=True)

    page.get_by_role("button", name="Upgrade to Pro").click()
    page.wait_for_url("**/billing/return?**", timeout=20000)
    expect(page.get_by_text("You're on Pro")).to_be_visible(timeout=20000)
    check("returning from checkout activates Pro", True)
    page.screenshot(path=str(out / "billing-return.png"))

    page.goto(f"{WEB}/billing")
    expect(page.get_by_text("You're on Pro").first).to_be_visible(timeout=15000)
    check("billing page shows the renewal", page.get_by_text("Renews automatically").count() == 1)
    check("payment history lists the charge", page.get_by_text("₦10,000").count() >= 1 and page.get_by_text("Paid", exact=True).count() >= 1)
    check("no upgrade button once on Pro", page.get_by_role("button", name="Upgrade to Pro").count() == 0)
    page.screenshot(path=str(out / "billing-pro.png"), full_page=True)

    # The account menu leads here.
    page.goto(f"{WEB}/today")
    page.get_by_role("button", name="Account menu").click()
    expect(page.get_by_role("menuitem", name="Plan and billing")).to_be_visible(timeout=10000)
    check("account menu links to Plan and billing", True)

    # The admin sees it.
    admin = login(browser, "admin").new_page()
    admin.goto(f"{WEB}/admin/billing")
    expect(admin.get_by_text(seed["engineer"]["email"])).to_be_visible(timeout=15000)
    check("admin billing lists the subscription", True)
    admin.get_by_role("tab", name="Payments").click()
    expect(admin.get_by_text("Orvix Pro, monthly").first).to_be_visible(timeout=15000)
    check("admin billing lists the payment", True)
    admin.screenshot(path=str(out / "admin-billing.png"))

    phone = login(browser, "engineer", width=390).new_page()
    phone.goto(f"{WEB}/billing")
    phone.wait_for_load_state("networkidle")
    check("no horizontal scroll at 390px", not phone.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"))
    phone.screenshot(path=str(out / "billing-phone.png"), full_page=True)
    browser.close()

print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
