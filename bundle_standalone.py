#!/usr/bin/env python3
"""Bundles index.html + styles.css + dataset.js + engine.js + app.js into a 100% self-contained offline HTML file."""
import base64
import json
import os

base = "/home/antigravity/kotoba-offline"
html = open(f"{base}/index.html", encoding="utf-8").read()
css = open(f"{base}/styles.css", encoding="utf-8").read()
data_js = open(f"{base}/data/dataset.js", encoding="utf-8").read()
engine_js = open(f"{base}/js/engine.js", encoding="utf-8").read()
neural_js = open(f"{base}/js/neural.js", encoding="utf-8").read()
app_js = open(f"{base}/js/app.js", encoding="utf-8").read()
icon_svg = open(f"{base}/icons/icon.svg", encoding="utf-8").read()
icon_png_b64 = base64.b64encode(open(f"{base}/icons/icon-192.png", "rb").read()).decode("ascii")
icon_svg_b64 = base64.b64encode(icon_svg.encode("utf-8")).decode("ascii")

standalone = html
standalone = standalone.replace('  <link rel="manifest" href="./manifest.webmanifest" />\n', "")
standalone = standalone.replace(
    'href="./icons/icon-192.png"',
    f'href="data:image/png;base64,{icon_png_b64}"'
)
standalone = standalone.replace(
    'href="./icons/icon.svg"',
    f'href="data:image/svg+xml;base64,{icon_svg_b64}"'
)
standalone = standalone.replace('<link rel="stylesheet" href="./styles.css" />', f"<style>\n{css}\n</style>")
standalone = standalone.replace('<script src="./data/dataset.js"></script>', f"<script>\n{data_js}\n</script>")
standalone = standalone.replace('<script src="./js/engine.js"></script>', f"<script>\n{engine_js}\n</script>")
standalone = standalone.replace('<script src="./js/neural.js"></script>', f"<script>\n{neural_js}\n</script>")
standalone = standalone.replace('<script src="./js/app.js"></script>', f"<script>\n{app_js}\n</script>")

out_path = f"{base}/kotoba-sos-standalone.html"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(standalone)

d = json.load(open(f"{base}/data/dataset.json", encoding="utf-8"))
v_cnt, k_cnt, p_cnt = len(d["vocab"]), len(d["kanji"]), len(d["phrases"])
size_b = os.path.getsize(out_path)
print(f"100% self-contained standalone file: {out_path} ({size_b:,} bytes / {size_b/1024:.1f} KB)")
print(f"Dataset counts: {v_cnt} vocab, {k_cnt} kanji, {p_cnt} phrases")
