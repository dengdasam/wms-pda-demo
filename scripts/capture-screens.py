"""抓取 WMS PDA 各页面真实截图，用于 docs/screens.html 与 README。

用法（需先启动 dev server，默认端口 5191）：
    npm run dev -- --port 5191
    python scripts/capture-screens.py            # 需要 playwright + chromium

每个场景使用独立浏览器上下文，IndexedDB 从种子态开始，因此截图可重复生成。
"""
import os
import sys

from playwright.sync_api import sync_playwright

URL = os.environ.get("SCREENS_URL", "http://localhost:5191/")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "screenshots")
os.makedirs(OUT, exist_ok=True)

results = []


def wait_ready(pg):
    pg.wait_for_selector(".pda-shell")
    pg.wait_for_timeout(500)


def tab(pg, name):
    pg.locator(f'.tab:has-text("{name}")').first.click()
    pg.wait_for_timeout(350)


def scan(pg, code, which=0):
    """在指定序号的扫码框输入并提交。"""
    pg.locator(".scan-input").nth(which).fill(code)
    pg.locator(".scan-btn").nth(which).click()
    pg.wait_for_timeout(400)


def shot(pg, name, desc):
    pg.screenshot(path=os.path.join(OUT, name))
    fb = pg.locator(".coach-line").inner_text().strip()
    results.append((name, desc, fb))


def run(pw, name, desc, fn):
    browser = pw.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width": 480, "height": 900}, device_scale_factor=2)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(URL)
    wait_ready(pg)
    fn(pg)
    shot(pg, name, desc)
    if errs:
        print(f"  [warn] {name} console errors: {errs}")
    ctx.close()
    browser.close()


def s1(pg):
    """收货：初始单据"""


def s2(pg):
    """收货：扫物料后出现确认数量卡"""
    scan(pg, "SKU:1002002")


def s3(pg):
    """收货：确认后进度 1/3"""
    scan(pg, "SKU:1002002")
    pg.locator("button:has-text('确认收货')").click()
    pg.wait_for_timeout(700)


def s4(pg):
    """拣货：库位校验通过"""
    tab(pg, "拣货")
    scan(pg, "SKU:1002003")
    scan(pg, "LOC:A-01-03-01", which=1)


def s5(pg):
    """拣货：扫错库位，错误态"""
    tab(pg, "拣货")
    scan(pg, "SKU:1002003")
    scan(pg, "LOC:B-02-01-01", which=1)


def s6(pg):
    """盘点：盲盘 + 一笔盘亏"""
    tab(pg, "盘点")
    scan(pg, "LOC:A-01-02-01")
    pg.locator("input[type=number]").first.fill("110")
    pg.locator("button:has-text('确认盘点')").click()
    pg.wait_for_timeout(700)


def s7(pg):
    """盘点：明盘（显示账面）"""
    tab(pg, "盘点")
    pg.locator("button:has-text('明盘')").click()
    pg.wait_for_timeout(250)
    scan(pg, "SKU:1002005")


def s8(pg):
    """移库：目标库位校验通过"""
    tab(pg, "移库")
    scan(pg, "SKU:1002002")
    scan(pg, "LOC:C-03-05-01", which=1)


def s9(pg):
    """库存：按物料过滤"""
    tab(pg, "库存")
    scan(pg, "SKU:1002004")


CASES = [
    ("01-receive.png", "收货入库 · 初始单据", s1),
    ("02-receive-qty.png", "收货入库 · 扫描后确认数量", s2),
    ("03-receive-done.png", "收货入库 · 确认后进度更新", s3),
    ("04-pick-verified.png", "拣货出库 · 库位校验通过", s4),
    ("05-pick-error.png", "拣货出库 · 扫错库位拦截", s5),
    ("06-count-blind.png", "盘点 · 盲盘与差异统计", s6),
    ("07-count-open.png", "盘点 · 明盘显示账面", s7),
    ("08-move-verified.png", "移库 · 目标库位校验通过", s8),
    ("09-stock-filter.png", "库存查询 · 按物料过滤", s9),
]

if __name__ == "__main__":
    with sync_playwright() as pw:
        for name, desc, fn in CASES:
            print(f"capture {name} ...", flush=True)
            run(pw, name, desc, fn)

    print("\n=== 结果 ===")
    for name, desc, fb in results:
        size = os.path.getsize(os.path.join(OUT, name)) // 1024
        print(f"{name:24} {size:4}KB  {desc:22} | 指导条: {fb}")
    sys.exit(0)
