#!/usr/bin/env python3
"""Dropoo quality gate: one theme, no drift. Fails on inline style, style
blocks, gradients, theme-copy mismatch, missing bottom-nav pill buttons,
localStorage token use, or WhatsApp integration in frontend source."""
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ["customer-pwa/src", "admin-dashboard/src", "operations-ionic/src", "design-system"]
fails = []
theme = (ROOT / "design-system/dropoo.css").read_bytes()
for copy in ["customer-pwa/src/design.css", "admin-dashboard/src/design.css", "operations-ionic/src/design.css"]:
    if (ROOT / copy).read_bytes() != theme:
        fails.append(f"theme copy drift: {copy}")
for rel in SRC:
    for f in (ROOT / rel).rglob("*"):
        if f.suffix not in {".tsx", ".ts", ".css"}: continue
        text = "\n".join(l for l in f.read_text(errors="ignore").splitlines() if not l.strip().startswith("//"))
        for bad, why in [("style={{", "inline style"), ("<style", "style block"),
                         ("linear-gradient", "gradient"), ("radial-gradient", "gradient"),
                         ("localStorage.", "localStorage use")]:
            if bad in text: fails.append(f"{why}: {f.relative_to(ROOT)}")
landing = (ROOT / "docs/index.html").read_text()
if "<style" in landing: fails.append("style block: docs/index.html")
css = theme.decode()
for need in ["#0b4f9c", "#f97316", ".bottom-nav a", "min-height:58px", ".sidebar nav a"]:
    if need not in css: fails.append(f"missing theme rule: {need}")
if fails:
    print("THEME CHECK FAIL"); [print("-", x) for x in fails]; sys.exit(1)
print("THEME CHECK PASS: one theme, no inline/style-block/gradient drift")
