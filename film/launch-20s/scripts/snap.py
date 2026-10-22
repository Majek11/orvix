"""Fast design-iteration stills: load the composition in Chrome, render chosen times, screenshot.
(The deliverable is always rendered by HyperFrames; this only speeds up iteration.)
Usage: python3 scripts/snap.py <out_dir> <t1> [t2 ...]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 1920, "height": 1080})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto((root / "index.html").as_uri())
    pg.wait_for_function("document.fonts.status === 'loaded' && !!window.__orvixRender")
    for t in sys.argv[2:]:
        pg.evaluate(f"window.__orvixRender({float(t)})")
        pg.screenshot(path=str(out / f"t{float(t):05.2f}.png"))
    print("errors:", errs)
    b.close()
