"""Seeds a verified engineer, an APPROVED mentor (curated), an admin and a booked session through the
real LOCAL Orvix API, the way users would:

- accounts sign up, and verification links are read from Mailpit (local mail catcher; nothing is
  delivered anywhere);
- the admin account is promoted with scripts/dev/make-admin.sh (local docker database only);
- the admin approves the mentor through the admin API.

Prints JSON for the other e2e scripts. Env: MAILPIT_URL (default http://localhost:8025),
DB_CONTAINER (default orvix-db).
"""
import datetime, json, os, re, subprocess, sys, time, uuid, urllib.request
from pathlib import Path

API = "http://localhost:8080/api/v1"
MAILPIT = os.environ.get("MAILPIT_URL", "http://localhost:8025") + "/api/v1"
ROOT = Path(__file__).resolve().parents[2]


def call(method, url, body=None, token=None, expect_ok=True):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode()
            return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        if expect_ok:
            sys.exit(f"{method} {url} -> {e.code} {t}")
        return e.code, (json.loads(t) if t.strip()[:1] in "{[" else t)


def verification_token(email, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        _, data = call("GET", f"{MAILPIT}/search?query=to:{email}")
        for m in (data or {}).get("messages", []):
            if "verify" in m["Subject"].lower():
                _, full = call("GET", f"{MAILPIT}/message/{m['ID']}")
                found = re.search(r"/verify-email/([A-Za-z0-9_-]+)", full["Text"])
                if found:
                    return found.group(1)
        time.sleep(0.5)
    sys.exit(f"No verification email for {email} in Mailpit")


run = uuid.uuid4().hex[:8]
pw = "Str0ng!Passw0rd-" + run
users = {}
for who, first in (("mentor", "Sarah"), ("engineer", "Alex"), ("admin", "Ada")):
    email = f"{who}-{run}@orvix.local"
    call("POST", f"{API}/auth/signup", {"email": email, "password": pw, "firstName": first, "lastName": who.title()})
    call("POST", f"{API}/auth/verify-email/{verification_token(email)}")
    users[who] = {"email": email, "password": pw}

subprocess.run([str(ROOT / "scripts/dev/make-admin.sh"), users["admin"]["email"]], check=True,
               stdout=subprocess.DEVNULL)

for who in users:
    _, login = call("POST", f"{API}/auth/login", {"email": users[who]["email"], "password": pw})
    users[who]["token"] = login["token"]
    users[who]["refresh"] = login["refreshToken"]

m = users["mentor"]["token"]
_, prof = call("GET", f"{API}/mentors/me", token=m)  # the UI creates the profile this way
call("PUT", f"{API}/mentors/me", {"headline": "Staff Engineer", "bio": "Distributed systems", "company": "Orvix",
                                   "role": "Staff", "yearsExperience": 9, "isPublished": True, "topics": ["SYSTEM_DESIGN"]}, m)
call("POST", f"{API}/mentors/me/scheduling/connect", {"calendlyUrl": "https://calendly.com/orvix-local/30min"}, m)
mentor_id = prof["id"]

e = users["engineer"]["token"]
pending_status, _ = call("GET", f"{API}/mentors/{mentor_id}/booking", token=e, expect_ok=False)
call("POST", f"{API}/admin/mentors/{mentor_id}/approve", {"note": "seeded for local testing"}, users["admin"]["token"])

_, ctx = call("GET", f"{API}/mentors/{mentor_id}/booking", token=e)
start = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) + datetime.timedelta(minutes=1)
_, sess = call("POST", f"{API}/mentors/{mentor_id}/book", {"topic": "SYSTEM_DESIGN", "context": "Review my idempotent payment retries",
               "bookingReference": str(uuid.uuid4()), "scheduledStart": start.isoformat(),
               "scheduledEnd": (start + datetime.timedelta(minutes=30)).isoformat(), "timezone": "UTC"}, e)
print(json.dumps({"sessionId": sess["id"], "mentorProfileId": mentor_id, "canBook": ctx.get("canBook"),
                  "bookingWhilePendingStatus": pending_status, **users}))
