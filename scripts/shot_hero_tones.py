#!/usr/bin/env python3
"""네 업종의 사진 없는 히어로를 390×844로 캡처해 한 장으로 붙인다."""
import http.server, os, socketserver, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ROOT = "/workspace/work/hero"
PORT = 8094
OUT = "/workspace/downloads/abi-v593-hero-tones.png"

handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=ROOT, **kw)  # noqa: E731
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

files = [("store.html", "매장·음식점"), ("pro.html", "전문직·서비스"), ("teacher.html", "강사·클래스"), ("b2b.html", "영업·B2B")]
shots = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True)
    for name, _label in files:
        pg = ctx.new_page()
        pg.goto(f"http://127.0.0.1:{PORT}/{name}", wait_until="networkidle", timeout=60000)
        pg.wait_for_timeout(1400)
        path = f"/workspace/work/hero/{name}.png"
        pg.screenshot(path=path)
        shots.append(path)
        pg.close()
    b.close()
httpd.shutdown()

images = [Image.open(s).convert("RGB") for s in shots]
gap = 16
width = sum(i.width for i in images) + gap * (len(images) - 1)
height = max(i.height for i in images)
canvas = Image.new("RGB", (width, height), "#FFFFFF")
x = 0
for im in images:
    canvas.paste(im, (x, 0))
    x += im.width + gap
canvas.save(OUT)
print(OUT, canvas.size)
