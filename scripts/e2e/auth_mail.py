"""Account lifecycle through the LOCAL API, with mail captured by Mailpit (nothing is delivered).

Covers the verification-first policy: signup gives no session, login is refused until the
emailed link is used, links are single-use and superseded by resends, password reset revokes old
sessions. Needs the local stack (docs/engineering/LOCAL_DEVELOPMENT.md) with SPRING_MAIL_HOST
pointing at Mailpit.

Usage: python3 scripts/e2e/auth_mail.py        (MAILPIT_URL defaults to http://localhost:8025)
"""
import json, os, re, uuid, urllib.request, time

API = "http://localhost:8080/api/v1"
MP = os.environ.get("MAILPIT_URL", "http://localhost:8025") + "/api/v1"


def call(method, url, body=None, token=None):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode(); return e.code, (json.loads(t) if t.strip().startswith("{") else t)


def mails_to(addr, subject_part):
    _, data = call("GET", f"{MP}/search?query=to:{addr}")
    out = []
    for m in (data or {}).get("messages", []):
        if subject_part.lower() in m["Subject"].lower():
            _, full = call("GET", f"{MP}/message/{m['ID']}")
            out.append(full)
    return out


def wait_mail(addr, subject_part, count=1, timeout=15):
    end = time.time() + timeout
    while time.time() < end:
        found = mails_to(addr, subject_part)
        if len(found) >= count:
            return found
        time.sleep(0.5)
    return mails_to(addr, subject_part)


ok = True
def check(name, cond, detail=""):
    global ok; ok &= bool(cond); print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""))

email = f"auth-{uuid.uuid4().hex[:8]}@orvix.local"; pw = "Initial-Passw0rd"
st, signup = call("POST", f"{API}/auth/signup", {"email": email, "password": pw, "firstName": "Ada", "lastName": "Lovelace"})
check("signup gives no session", st == 201 and not signup.get("token") and not signup.get("refreshToken"), str(signup)[:120])

st, again = call("POST", f"{API}/auth/signup", {"email": email, "password": "Other-Passw0rd", "firstName": "X", "lastName": "Y"})
check("duplicate signup looks identical (no enumeration)", st == 201 and not again.get("token"))

st, body = call("POST", f"{API}/auth/login", {"email": email, "password": pw})
check("login before verification is refused with EMAIL_NOT_VERIFIED", st == 403 and body.get("code") == "EMAIL_NOT_VERIFIED", f"{st} {body}")
st, _ = call("POST", f"{API}/auth/login", {"email": email, "password": "Wrong-Passw0rd"})
check("wrong password is a plain failure (no verification state leaked)", st == 400, str(st))

first = wait_mail(email, "verif")
check("verification email captured by Mailpit", len(first) >= 1)
link1 = re.search(r"/verify-email/([A-Za-z0-9_-]+)", first[0]["Text"]).group(1)
check("link token has 256-bit entropy (43 base64url chars)", len(link1) == 43, str(len(link1)))

# Wait out the resend cooldown, then resend: the old link stops working.
time.sleep(61)
st, _ = call("POST", f"{API}/auth/resend-verification", {"email": email})
check("resend accepted", st == 200, str(st))
mails = wait_mail(email, "verif", count=2)
links = [re.search(r"/verify-email/([A-Za-z0-9_-]+)", m["Text"]).group(1) for m in mails]
link2 = next((l for l in links if l != link1), None)
check("resend sends a new link", link2 is not None)
st, _ = call("POST", f"{API}/auth/verify-email/{link1}")
check("superseded link is refused", st == 400, str(st))
st, _ = call("POST", f"{API}/auth/verify-email/{link2}")
check("new link verifies", st == 200, str(st))
st, _ = call("POST", f"{API}/auth/verify-email/{link2}")
check("verification link is single-use", st == 400, str(st))
st, unknown = call("POST", f"{API}/auth/resend-verification", {"email": "nobody-" + email})
check("resend for unknown address answers the same", st == 200, str(st))

st, login = call("POST", f"{API}/auth/login", {"email": email, "password": pw})
check("login after verification", st == 200 and login.get("emailVerified") is True, str(st))
st, _ = call("GET", f"{API}/today", token=login["token"])
check("verified session reaches protected API", st == 200, str(st))

st, _ = call("POST", f"{API}/auth/password-reset/request", {"email": email})
check("reset request accepted", st == 200, str(st))
st, _ = call("POST", f"{API}/auth/password-reset/request", {"email": "nobody-" + email})
check("reset request for unknown email looks identical", st == 200, str(st))
m = wait_mail(email, "reset")
tok = re.search(r"token=([A-Za-z0-9_-]+)", m[0]["Text"] if m else "")
st, _ = call("POST", f"{API}/auth/password-reset/confirm", {"token": tok.group(1), "newPassword": "Changed-Passw0rd"})
check("reset confirm", st == 200, str(st))
st, _ = call("POST", f"{API}/auth/password-reset/confirm", {"token": tok.group(1), "newPassword": "Another-Passw0rd"})
check("reset link is single-use", st == 400, str(st))
st, _ = call("GET", f"{API}/today", token=login["token"])
check("access token issued before the reset is revoked immediately", st == 401, str(st))
st, _ = call("POST", f"{API}/auth/refresh", {"refreshToken": login["refreshToken"]})
check("refresh token issued before the reset is revoked", st >= 400, str(st))
st, _ = call("POST", f"{API}/auth/login", {"email": email, "password": pw})
check("old password refused", st == 400, str(st))
st, _ = call("POST", f"{API}/auth/login", {"email": email, "password": "Changed-Passw0rd"})
check("new password works", st == 200, str(st))
print("ALL PASS" if ok else "SOME FAILED")
raise SystemExit(0 if ok else 1)
