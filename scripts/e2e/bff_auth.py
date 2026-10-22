"""Session cookies, CSRF and browser security headers, through the LOCAL web app's same-origin proxy.

Needs the web app on :3000 (ideally a production build: `npm run build && npm start`) and the API.
Usage: python3 scripts/e2e/bff_auth.py <seed.json>
"""
import json, sys, urllib.request, http.cookiejar

WEB = "http://localhost:3000"
seed = json.load(open(sys.argv[1]))
ok = True


def check(name, cond, detail=""):
    global ok
    ok &= bool(cond)
    print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar), NoRedirect)


def req(method, path, body=None, headers=None):
    r = urllib.request.Request(WEB + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                               headers={"Content-Type": "application/json", **(headers or {})})
    try:
        resp = opener.open(r)
        return resp.status, resp.headers, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.headers, e.read().decode()


u = seed["engineer"]
same_origin = {"Origin": WEB}

st, h, body = req("POST", "/api/backend/auth/login", {"email": u["email"], "password": u["password"]}, same_origin)
data = json.loads(body) if body else {}
cookies = h.get_all("Set-Cookie") or []
at = next((c for c in cookies if c.startswith("orvix_at=")), "")
rt = next((c for c in cookies if c.startswith("orvix_rt=")), "")
check("login through the proxy succeeds", st == 200, str(st))
check("no token in the JSON the browser receives", "token" not in data and "refreshToken" not in data, str(list(data))[:80])
check("access cookie is HttpOnly + SameSite=Lax + Path=/", all(x in at.lower() for x in ("httponly", "samesite=lax", "path=/")), at[:12] + "…" + at[-60:])
check("refresh cookie is HttpOnly", "httponly" in rt.lower())
check("no Secure flag on plain-HTTP localhost (would break local login)", "secure" not in at.lower())

st, _, _ = req("GET", "/api/backend/today")
check("authenticated call through the proxy", st == 200, str(st))

st, _, body = req("POST", "/api/backend/journey/milestone", {"milestone": "x"}, {"Origin": "https://evil.example"})
check("cross-site state-changing request is refused (CSRF)", st == 403, f"{st} {body[:80]}")
st, _, _ = req("POST", "/api/backend/journey/milestone", {"milestone": "x"}, {"Sec-Fetch-Site": "cross-site"})
check("cross-site per Sec-Fetch-Site is refused", st == 403, str(st))
st, _, _ = req("POST", "/api/backend/auth/refresh", {}, same_origin)
check("the refresh endpoint is not reachable from the browser", st == 404, str(st))
st, _, _ = req("GET", "/api/backend/%2e%2e/%2e%2e/actuator/health")
check("encoded ../ cannot escape the API prefix", st in (400, 404), str(st))

# Simulate the browser dropping the expired access cookie: the proxy must renew from the refresh cookie.
for c in list(jar):
    if c.name == "orvix_at":
        jar.clear(c.domain, c.path, c.name)
st, h, _ = req("GET", "/api/backend/today")
renewed = [c for c in (h.get_all("Set-Cookie") or []) if c.startswith("orvix_at=")]
check("expired access cookie is renewed transparently", st == 200 and renewed, f"{st} renewed={bool(renewed)}")

st, h, _ = req("POST", "/api/backend/auth/logout", None, same_origin)
cleared = [c for c in (h.get_all("Set-Cookie") or []) if "max-age=0" in c.lower()]
check("logout clears the session cookies", st == 204 and len(cleared) >= 2, f"{st} cleared={len(cleared)}")
st, _, _ = req("GET", "/api/backend/today")
check("after logout the session is gone", st == 401, str(st))

st, h, _ = req("GET", "/login")
csp = h.get("Content-Security-Policy", "")
check("CSP present", "default-src 'self'" in csp and "frame-ancestors 'none'" in csp, csp[:90])
check("CSP allows the media server", "livekit" in csp or "localhost:7880" in csp)
check("X-Content-Type-Options nosniff", h.get("X-Content-Type-Options") == "nosniff")
check("Referrer-Policy set", h.get("Referrer-Policy") == "strict-origin-when-cross-origin")
check("Permissions-Policy limits camera/mic to this site", "camera=(self)" in h.get("Permissions-Policy", ""))
check("X-Frame-Options DENY", h.get("X-Frame-Options") == "DENY")
print("HSTS header:", h.get("Strict-Transport-Security") or "(not sent)")
print("ALL PASS" if ok else "SOME FAILED")
raise SystemExit(0 if ok else 1)
