"""Engineer journey through the LOCAL API: register -> verify (Mailpit) -> log in -> onboarding ->
explore -> challenge -> submit -> review by an authorised reviewer -> feedback -> progress.
Prints each step and exits non-zero if any fails.

Usage: python3 scripts/e2e/engineer_journey.py   (MAILPIT_URL, DB_CONTAINER as for seed.py)
"""
import json, os, re, subprocess, sys, time, uuid, urllib.request
from pathlib import Path
API = "http://localhost:8080/api/v1"
MAILPIT = os.environ.get("MAILPIT_URL", "http://localhost:8025") + "/api/v1"
ROOT = Path(__file__).resolve().parents[2]

def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t = e.read().decode(); return e.code, (json.loads(t) if t.strip()[:1] in "{[" else t)

failures = 0
def step(name, st, ok, detail=""):
    global failures
    good = ok(st)
    failures += 0 if good else 1
    print(("PASS " if good else "FAIL ") + f"{name} [{st}]" + (f" — {detail}" if detail else ""))
    return good

def mailpit(path):
    with urllib.request.urlopen(MAILPIT + path) as r:
        return json.loads(r.read().decode())

def verify_via_mailpit(email):
    end = time.time() + 20
    while time.time() < end:
        for m in mailpit(f"/search?query=to:{email}").get("messages", []):
            text = mailpit(f"/message/{m['ID']}")["Text"]
            found = re.search(r"/verify-email/([A-Za-z0-9_-]+)", text)
            if found:
                return call("POST", f"/auth/verify-email/{found.group(1)}")[0]
        time.sleep(0.5)
    return None

PASSWORD = "Journey-Passw0rd"
email = f"journey-{uuid.uuid4().hex[:8]}@orvix.local"
st, r = call("POST", "/auth/signup", {"email": email, "password": PASSWORD, "firstName": "June", "lastName": "Engineer"})
step("register (no session yet)", st, lambda s: s == 201 and not (r or {}).get("token"))
st, r = call("POST", "/auth/login", {"email": email, "password": PASSWORD})
step("protected access denied before verification", st, lambda s: s == 403 and r.get("code") == "EMAIL_NOT_VERIFIED")
st = verify_via_mailpit(email)
step("verify email from the Mailpit message", st, lambda s: s == 200)
st, r = call("POST", "/auth/login", {"email": email, "password": PASSWORD})
step("log in", st, lambda s: s == 200)
tok = r["token"]

st, r = call("POST", "/journey/onboarding", {"technologies": ["Java", "PostgreSQL"], "interests": ["payments"],
                                            "industries": ["fintech"], "experienceLevel": "JUNIOR"}, tok)
step("onboarding: choose a direction", st, lambda s: s in (200, 201), json.dumps(r)[:160])
st, r = call("GET", "/journey/onboarding/status", token=tok)
step("onboarding status", st, lambda s: s == 200, json.dumps(r)[:120])

st, r = call("GET", "/journey/catalog", token=tok)
step("explore: company catalog", st, lambda s: s == 200, f"{len(r) if isinstance(r, list) else '?'} companies")
st, r = call("GET", "/journey/companies/enrolled", token=tok)
step("enrolled company", st, lambda s: s == 200, json.dumps(r)[:120])
st, r = call("GET", "/journey/simulation", token=tok)
step("current sprint / simulation", st, lambda s: s == 200, json.dumps(r)[:120])
st, r = call("GET", "/journey/workspace", token=tok)
step("workspace (assigned work)", st, lambda s: s == 200, json.dumps(r)[:120])

st, exps = call("GET", "/experiences", token=tok)
step("challenges list", st, lambda s: s == 200 and isinstance(exps, list) and len(exps) > 0, f"{len(exps) if isinstance(exps, list) else '?'} challenges")
exp = exps[0]
st, r = call("GET", f"/experiences/{exp['id']}", token=tok)
step("open a challenge", st, lambda s: s == 200, (r or {}).get("title", "") if isinstance(r, dict) else "")

SUBMISSION = f"Idempotency keys + outbox; retries with backoff. [run {uuid.uuid4().hex[:8]}]"
st, r = call("POST", f"/experiences/{exp['id']}/submissions", {"content": SUBMISSION}, tok)
step("submit work", st, lambda s: s in (200, 201))
st, r = call("POST", f"/experiences/{exp['id']}/submissions", {"content": "second"}, tok)
step("duplicate submission is refused cleanly (not 500)", st, lambda s: 400 <= s < 500, str(r)[:120])

st, r = call("GET", "/today", token=tok)
in_review = [i for i in (r or {}).get("inReview", [])] if isinstance(r, dict) else []
step("Today shows the submission waiting for review", st, lambda s: s == 200 and any(i.get("kind") == "SUBMISSION" for i in in_review), json.dumps(in_review)[:160])
st, r = call("GET", "/reviews/received", token=tok)
step("feedback list (empty until reviewed)", st, lambda s: s == 200, json.dumps(r)[:80])
st, r = call("GET", "/reviews/pending", token=tok)
step("engineer cannot list peers' submissions", st, lambda s: s == 403)
st, r = call("GET", "/timeline", token=tok)
step("progress timeline records the submission", st, lambda s: s == 200 and any("SUBMITTED" in e.get("eventType", "") for e in (r or [])), f"{len(r) if isinstance(r, list) else '?'} events")
st, r = call("GET", "/engineer/record", token=tok)
step("engineer record", st, lambda s: s == 200)
# An authorised reviewer (local admin, promoted with the local-only script) reviews the work.
rev_email = f"journey-reviewer-{uuid.uuid4().hex[:8]}@orvix.local"
call("POST", "/auth/signup", {"email": rev_email, "password": PASSWORD, "firstName": "Rita", "lastName": "Reviewer"})
verify_via_mailpit(rev_email)
subprocess.run([str(ROOT / "scripts/dev/make-admin.sh"), rev_email], check=True, stdout=subprocess.DEVNULL)
_, rv = call("POST", "/auth/login", {"email": rev_email, "password": PASSWORD})
rtok = rv["token"]
st, pending = call("GET", "/reviews/pending", token=rtok)
mine = [p for p in (pending or []) if p.get("submissionContent") == SUBMISSION]
step("authorised reviewer sees the submission waiting", st, lambda s: s == 200 and len(mine) > 0)
st, _ = call("POST", f"/reviews/submissions/{mine[0]['submissionId']}", {"feedback": "Solid idempotency approach; add a dead-letter path."}, rtok)
step("authorised reviewer reviews it", st, lambda s: s == 201)
st, r = call("GET", "/reviews/received", token=tok)
step("engineer sees the feedback", st, lambda s: s == 200 and any("dead-letter" in x.get("feedback", "") for x in r))

st, r = call("GET", "/journey/resume", token=tok)
step("resume where I left off", st, lambda s: s == 200, json.dumps(r)[:120])

print(f"\n{'ALL PASS' if failures == 0 else str(failures) + ' FAILED'}")
sys.exit(1 if failures else 0)
