"""Change the site's public address in every file that contains it (canonical, hreflang, sitemap, robots).

Usage:  python scripts/set-site-url.py https://new-address.example
The current address is read from public/robots.txt.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public"

if len(sys.argv) != 2 or not re.fullmatch(r"https://[a-z0-9.-]+", sys.argv[1].rstrip("/")):
    sys.exit("Usage: python scripts/set-site-url.py https://your-domain (no path, no trailing slash)")
new = sys.argv[1].rstrip("/")
old = re.search(r"Sitemap: (https://[^/\s]+)/sitemap\.xml", (ROOT / "robots.txt").read_text(encoding="utf-8")).group(1)
if old == new:
    sys.exit(f"Already set to {new}")

changed = 0
for path in ROOT.rglob("*"):
    if path.suffix in {".html", ".xml", ".txt"}:
        text = path.read_text(encoding="utf-8")
        if old in text:
            path.write_text(text.replace(old, new), encoding="utf-8", newline="\n")
            changed += 1
            print(f"updated {path.relative_to(ROOT)}")
print(f"{old} -> {new} in {changed} file(s)")
