"""Render the link-preview images (public/og/og-pl.png, og-en.png) from og.html with headless Edge or Chrome.

Usage:  python scripts/og/render-og.py
Re-run after changing the headline so shared links show the current text.
"""
import pathlib
import shutil
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent.parent / "public" / "og"
CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome", "chromium", "msedge",
]
browser = next((c for c in CANDIDATES if pathlib.Path(c).exists() or shutil.which(c)), None)
if not browser:
    sys.exit("No Edge or Chrome found. Install one, or edit CANDIDATES.")

OUT.mkdir(parents=True, exist_ok=True)
for lang in ("pl", "en"):
    target = OUT / f"og-{lang}.png"
    subprocess.run([
        browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
        "--window-size=1200,630", "--virtual-time-budget=2000", f"--screenshot={target}",
        (HERE / "og.html").as_uri() + f"#{lang}",
    ], check=True, capture_output=True)
    print(f"wrote {target.relative_to(OUT.parent.parent)} ({target.stat().st_size // 1024} KB)")
