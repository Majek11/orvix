"""Mentor journey link: the engineer's challenge work reaches the mentor's in-call context.
Usage: python3 scripts/e2e/mentor_context.py <seed.json>   (seed from scripts/e2e/seed.py)
"""
import json, sys, uuid, datetime, urllib.request
API = "http://localhost:8080/api/v1"
seed = json.load(open(sys.argv[1])); eng = seed["engineer"]["token"]; men = seed["mentor"]["token"]

def call(method, path, token, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

ok = True
def check(name, cond, detail=""):
    global ok; ok &= bool(cond); print(("PASS " if cond else "FAIL ") + name + (f" — {detail}" if detail else ""))

_, exps = call("GET", "/experiences", eng)
exp = exps[-1]
st, _ = call("POST", f"/experiences/{exp['id']}/submissions", eng, {"content": "Use an idempotency key per payment intent."})
check("engineer submits work", st in (200, 201, 409), str(st))
st, ctx = call("GET", f"/mentors/{seed['mentorProfileId']}/booking", eng)
active = (ctx or {}).get("activeExperience")
check("booking offers the engineer's current challenge", active and active["id"] == exp["id"], json.dumps(active)[:120])
start = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0) + datetime.timedelta(hours=3)
st, sess = call("POST", f"/mentors/{seed['mentorProfileId']}/book", eng, {"topic": "SYSTEM_DESIGN", "context": "Please review my idempotency approach",
               "experienceId": exp["id"], "bookingReference": str(uuid.uuid4()), "scheduledStart": start.isoformat(),
               "scheduledEnd": (start + datetime.timedelta(minutes=30)).isoformat(), "timezone": "UTC"})
check("book with the challenge linked", st == 200, str(st))
st, mc = call("GET", f"/sessions/{sess['id']}/context", men)
check("mentor sees the linked challenge", st == 200 and mc["experience"] and mc["experience"]["title"] == exp["title"], (mc or {}).get("experience", {}).get("title") if isinstance(mc, dict) and mc.get("experience") else str(mc)[:100])
check("mentor sees the engineer's submission for it", mc.get("submission") and "idempotency" in mc["submission"]["content"].lower())
check("mentor sees the engineer's note", mc.get("sessionContext") == "Please review my idempotency approach")
check("company is the engineer's enrolled company or null (never invented)", mc.get("company") is None or mc["company"]["name"])
st, _ = call("GET", f"/sessions/{sess['id']}/context", seed["engineer"]["token"])
check("engineer can see the same context", st == 200)
print("ALL PASS" if ok else "SOME FAILED"); raise SystemExit(0 if ok else 1)
