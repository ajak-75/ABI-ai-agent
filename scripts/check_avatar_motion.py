#!/usr/bin/env python3
"""아바타가 실제로 움직이는지 확인 — 화면의 transform 값을 시간차로 비교한다."""
import http.server, os, socketserver, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
PORT = 8097

handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=DIST, **kw)  # noqa: E731
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle", timeout=60000)
    pg.wait_for_selector("[data-testid=director-character]", timeout=30000)
    pg.wait_for_timeout(700)
    frames = []
    for _ in range(6):
        frames.append(
            pg.evaluate(
                """() => {
                  const el = document.querySelector('[data-testid=director-character]');
                  return getComputedStyle(el).transform;
                }"""
            )
        )
        pg.wait_for_timeout(420)
    print("transforms:")
    for f in frames:
        print("  ", f)
    moving = len(set(frames)) > 1
    print("MOVING:", moving)
    b.close()
httpd.shutdown()
raise SystemExit(0 if moving else 1)
