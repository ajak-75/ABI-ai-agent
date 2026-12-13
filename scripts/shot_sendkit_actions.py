import http.server, os, socketserver, threading, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist"); PORT = 8093
handler=lambda *a,**kw: http.server.SimpleHTTPRequestHandler(*a, directory=DIST, **kw)
socketserver.TCPServer.allow_reuse_address=True
httpd=socketserver.TCPServer(("127.0.0.1",PORT),handler); threading.Thread(target=httpd.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page(); pg.goto(f"http://127.0.0.1:{PORT}/",wait_until="networkidle",timeout=60000)
    pg.wait_for_selector("text=아비 영업본부장",timeout=30000)
    pg.get_by_test_id("home-feature-build").click(); pg.wait_for_selector("text=01 상호·이름",timeout=30000)
    pg.get_by_label("상호").fill("모모네 빵집")
    pg.get_by_label("전화번호").fill("010-0000-0000")
    pg.get_by_test_id("sales-build-button").click()
    pg.wait_for_selector("[data-testid=sales-site-url]",timeout=150000)
    pg.wait_for_timeout(2500)
    pg.evaluate("""() => {
      const el = [...document.querySelectorAll('div,span')].find(n => n.textContent.trim()==='02 손님께 보낼 인사말' && n.children.length===0);
      if (el) el.scrollIntoView({block:'start'});
    }""")
    pg.wait_for_timeout(800)
    pg.screenshot(path="/workspace/downloads/abi-v594-sendkit-actions.png")
    b.close()
httpd.shutdown()
print("ok")
