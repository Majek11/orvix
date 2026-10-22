"""Stale-token protection WITHOUT webhooks: proves the API's periodic reconciler evicts a removed
participant who reconnects with a token issued before the removal.

Run against a LiveKit server with NO webhook configured (so only the reconciler can act) and an API
started with a short ORVIX_MEET_RECONCILE_INTERVAL (e.g. 15s).
Usage: python3 scripts/e2e/meet_reconcile_without_webhooks.py <seed.json> [interval_seconds]
"""
import json, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

seed = json.load(open(sys.argv[1]))
interval = int(sys.argv[2]) if len(sys.argv) > 2 else 15
API = "http://localhost:8080/api/v1"
WEB = "http://localhost:3000"
UMD = str(Path(__file__).resolve().parents[2] / "orvix-web/node_modules/livekit-client/dist/livekit-client.umd.js")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
sid = seed["sessionId"]


def api(method, path, token):
    req = urllib.request.Request(API + path, method=method, headers={"Authorization": "Bearer " + token})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


st, stale = api("POST", f"/sessions/{sid}/meet/token", seed["engineer"]["token"])
assert st == 200, st
api("POST", f"/sessions/{sid}/meet/token", seed["mentor"]["token"])  # opens the room
st, _ = api("POST", f"/sessions/{sid}/meet/remove/{stale['participantIdentity']}", seed["mentor"]["token"])
assert st == 200, st

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, headless=True)
    page = browser.new_page()
    page.goto(f"{WEB}/login")
    page.add_script_tag(path=UMD)
    result = page.evaluate("""async ([url, token, maxMs]) => {
        const room = new LivekitClient.Room();
        try { await room.connect(url, token); } catch (e) { return {connected: false, detail: String(e && e.message || e)}; }
        const t0 = Date.now();
        while (room.state === 'connected' && Date.now() - t0 < maxMs) await new Promise(r => setTimeout(r, 250));
        return {connected: true, evicted: room.state !== 'connected', afterMs: Date.now() - t0};
    }""", [stale["serverUrl"], stale["token"], (interval * 2 + 15) * 1000])
    browser.close()

print(json.dumps(result))
if not result["connected"]:
    print(f"PASS stale token refused outright ({result['detail']})")
elif result["evicted"]:
    print(f"PASS without webhooks, the reconciler evicted the stale-token participant after {result['afterMs'] / 1000:.1f}s "
          f"(bound: one interval, {interval}s)")
else:
    print("FAIL stale-token participant was never evicted")
    sys.exit(1)
