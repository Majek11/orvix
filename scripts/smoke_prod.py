#!/usr/bin/env python3
"""Post-deploy smoke test for a real Orvix deployment (or a local one with --allow-http).

Read-only by default: it creates no accounts, sends no email and changes no data. Unsigned webhook
probes are rejected by the API and are not counted as misconfiguration on the integration page.

    scripts/smoke-prod.sh --web https://useorvix.site --api https://orvix-api.onrender.com

With an administrator account it also signs in through the web app (exactly like a browser), reads
the integration status of the API and the web app, and fails if anything required for launch is not
ready:

    SMOKE_ADMIN_EMAIL=you@example.com SMOKE_ADMIN_PASSWORD=... scripts/smoke-prod.sh --web ... --api ... \
        [--live-checks]       # also run each service's live check (read-only calls to SMTP, LiveKit, GitHub, Sentry)
        [--send-test-email]   # also send one test email to the admin's own address

Exit code 0 = everything passed (warnings allowed), 1 = at least one check failed.
"""
import argparse
import http.cookiejar
import json
import os
import sys
import urllib.error
import urllib.request

results = {"pass": 0, "fail": 0, "warn": 0}


def report(kind, name, detail=""):
    results[kind] += 1
    print(f"{kind.upper():5} {name}" + (f" — {detail}" if detail else ""), flush=True)


def check(name, ok, detail=""):
    report("pass" if ok else "fail", name, "" if ok else detail)
    return ok


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def request(url, method="GET", body=None, headers=None, opener=None, follow=True):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "User-Agent": "orvix-smoke-test", **({"Content-Type": "application/json"} if data else {}), **(headers or {})})
    op = opener or (urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect))
    try:
        with op.open(req, timeout=30) as r:
            return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        return None, {}, str(e)


def header(headers, name):
    for k, v in headers.items():
        if k.lower() == name.lower():
            return v
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--web", required=True, help="web app origin, e.g. https://useorvix.site")
    ap.add_argument("--api", required=True, help="API origin (without /api/v1), e.g. https://orvix-api.onrender.com")
    ap.add_argument("--allow-http", action="store_true", help="allow http:// (local runs only)")
    ap.add_argument("--live-checks", action="store_true")
    ap.add_argument("--send-test-email", action="store_true")
    args = ap.parse_args()
    web, api = args.web.rstrip("/"), args.api.rstrip("/")
    https = web.startswith("https://") and api.startswith("https://")
    if not https and not args.allow_http:
        sys.exit("Both URLs must be https:// (use --allow-http for a local stack).")

    print(f"Orvix smoke test\n  web: {web}\n  api: {api}\n")

    # ── API ──────────────────────────────────────────────────────────────────────
    status, _, body = request(f"{api}/actuator/health")
    if not check("API health is UP", status == 200 and '"UP"' in body, f"HTTP {status}: {body[:120]}"):
        print("\nThe API is not reachable or not healthy; later checks would only repeat that.")
        return finish()

    status, _, body = request(f"{api}/api/v1/admin/integrations")
    check("API refuses unauthenticated requests", status == 401, f"HTTP {status}")
    check("API errors do not echo the request path", "/api/v1/admin" not in body, body[:120])

    status, headers, _ = request(f"{api}/api/v1/auth/login", method="OPTIONS", headers={
        "Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    check("API CORS refuses other origins", header(headers, "Access-Control-Allow-Origin") is None,
          f"allowed {header(headers, 'Access-Control-Allow-Origin')}")
    status, headers, _ = request(f"{api}/api/v1/auth/login", method="OPTIONS", headers={
        "Origin": web, "Access-Control-Request-Method": "POST"})
    allowed = header(headers, "Access-Control-Allow-Origin")
    if allowed == web:
        report("pass", "API CORS allows the web origin")
    else:
        # Browsers reach the API only through the web app's proxy, so this only matters for direct calls.
        report("warn", "API CORS does not list the web origin", f"CORS_ALLOWED_ORIGINS should include {web}")

    for name, path, headers in [
        ("LiveKit webhook", "/api/v1/meet/livekit/webhook", {"Content-Type": "application/webhook+json"}),
        ("GitHub webhook", "/api/v1/github/webhook", {"Content-Type": "application/json"}),
        ("Calendly webhook", "/api/v1/integrations/scheduling/webhook", {"Content-Type": "application/json"}),
    ]:
        status, _, _ = request(f"{api}{path}", method="POST", body={}, headers=headers)
        # 401 = signature required; 503 = that integration is switched off. Both refuse the request.
        check(f"{name} refuses unsigned requests", status in (401, 503), f"HTTP {status}")

    # ── Web app ──────────────────────────────────────────────────────────────────
    status, headers, _ = request(f"{web}/")
    check("web home page loads", status == 200, f"HTTP {status}")
    csp = header(headers, "Content-Security-Policy") or ""
    check("Content-Security-Policy is set", "default-src 'self'" in csp and "frame-ancestors 'none'" in csp, csp[:120])
    check("X-Frame-Options is DENY", header(headers, "X-Frame-Options") == "DENY")
    check("X-Content-Type-Options is nosniff", header(headers, "X-Content-Type-Options") == "nosniff")
    check("Referrer-Policy is set", bool(header(headers, "Referrer-Policy")))
    hsts = header(headers, "Strict-Transport-Security")
    if https:
        check("HSTS is on", bool(hsts) and "max-age=" in hsts, "missing (ORVIX_ENABLE_HSTS must not be false)")

    status, headers, _ = request(f"{web}/today", follow=False)
    check("signed-in pages redirect visitors to /login", status in (302, 303, 307, 308)
          and "/login" in (header(headers, "Location") or ""), f"HTTP {status}")
    status, _, _ = request(f"{web}/api/backend/auth/refresh", method="POST", body={}, headers={"Origin": web})
    check("the proxy never exposes token refresh", status == 404, f"HTTP {status}")
    status, _, _ = request(f"{web}/api/backend/auth/login", method="POST",
                           body={"email": "nobody@example.com", "password": "x"}, headers={"Origin": "https://evil.example"})
    check("the proxy refuses cross-site requests (CSRF)", status == 403, f"HTTP {status}")

    # ── Signed in as an administrator ───────────────────────────────────────────
    email, password = os.environ.get("SMOKE_ADMIN_EMAIL"), os.environ.get("SMOKE_ADMIN_PASSWORD")
    if not (email and password):
        report("warn", "admin checks SKIPPED", "set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD to read integration status")
        return finish()

    jar = http.cookiejar.CookieJar()
    browser = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    same_origin = {"Origin": web}
    status, headers, body = request(f"{web}/api/backend/auth/login", method="POST",
                                    body={"email": email, "password": password}, headers=same_origin, opener=browser)
    if not check("admin signs in through the web app", status == 200, f"HTTP {status}: {body[:120]}"):
        return finish()
    check("no tokens reach the browser in the login response", '"token"' not in body and '"refreshToken"' not in body)
    cookies = {c.name: c for c in jar}
    at = cookies.get("orvix_at")
    check("session cookie is HttpOnly", at is not None and at.has_nonstandard_attr("HttpOnly"))
    if https:
        check("session cookie is Secure", at is not None and at.secure)

    try:
        status, _, body = request(f"{web}/api/backend/admin/integrations", opener=browser)
        if not check("integration status is readable (account is an administrator)", status == 200, f"HTTP {status}"):
            return finish()
        api_items = json.loads(body)
        status, _, body = request(f"{web}/api/ops/web-status", opener=browser)
        web_items = json.loads(body) if status == 200 else []
        check("web app integration status is readable", status == 200, f"HTTP {status}")

        if args.live_checks:
            for item in api_items:
                if item["liveCheck"] and item["state"] not in ("OFF", "MISCONFIGURED"):
                    status, _, body = request(f"{web}/api/backend/admin/integrations/{item['key']}/check",
                                              method="POST", headers=same_origin, opener=browser)
                    if status == 200:
                        api_items = [json.loads(body) if i["key"] == item["key"] else i for i in api_items]
        if args.send_test_email:
            status, _, body = request(f"{web}/api/backend/admin/integrations/email/test",
                                      method="POST", headers=same_origin, opener=browser)
            if status == 200:
                api_items = [json.loads(body) if i["key"] == "email" else i for i in api_items]

        print()
        for item in api_items + web_items:
            state = item["state"]
            label = f"{item['name']}: {state}"
            if state in ("MISCONFIGURED", "FAILING") or (item["requiredForLaunch"] and state == "OFF"):
                report("fail", label, item["summary"])
            elif state == "OFF":
                report("warn", label, item["summary"])
            else:
                report("pass", label, item["summary"] if state == "CONFIGURED" else "")
    finally:
        request(f"{web}/api/backend/auth/logout", method="POST", body={}, headers=same_origin, opener=browser)
    return finish()


def finish():
    print(f"\n{results['pass']} passed, {results['warn']} warnings, {results['fail']} failed")
    return 0 if results["fail"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
