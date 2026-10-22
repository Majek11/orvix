"""Determinism check: renders a composition's frames in sequence (as HyperFrames does) and compares
each second against a fresh page rendering that time alone. Any difference means some primitive carries
state from frame to frame (e.g. compounding opacity). Run after changing the library or a template.
Usage: python3 scripts/determinism_check.py <composition.html> [...]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
SEL = ".om-tile,.om-eng,.om-panel,.om-dl,.om-eng-item,.om-ch-req li,.om-node,.om-annotation,.om-editor,.om-title .om-w,.om-thread-line"
def state(pg, t):
    return pg.evaluate(f"""()=>{{window.__omRender({t}); return [...document.querySelectorAll('{SEL}')].map(e=>{{const c=getComputedStyle(e); return c.opacity+'|'+c.filter+'|'+c.transform+'|'+(e.getAttribute('d')||'')}}).join(',')}}""")
def page(b, comp):
    pg = b.new_page(viewport={"width": 1920, "height": 1080})
    pg.goto((root / comp).as_uri()); pg.wait_for_function("document.fonts.status==='loaded' && !!window.__omRender")
    return pg
failed = False
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--allow-file-access-from-files"])
    for comp in sys.argv[1:]:
        a = page(b, comp); dur = a.evaluate("window.__omDuration"); bad = []
        for k in range(int(dur * 15) + 1):
            t = min(k / 15, dur)
            seq = state(a, t)
            if k % 15 == 0:
                c = page(b, comp)
                if state(c, t) != seq: bad.append(t)
                c.close()
        print(("PASS" if not bad else "FAIL") + f"  {comp}: sequential render == fresh render" + (f" (differs at {bad})" if bad else ""))
        failed = failed or bool(bad)
        a.close()
    b.close()
sys.exit(1 if failed else 0)
