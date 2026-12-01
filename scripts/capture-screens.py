"""抓取 WMS PDA 各页面真实截图，用于 docs/screens.html 与 README。

用法（需先启动 dev server，默认端口 5193）：
    npm run dev -- --port 5193
    python scripts/capture-screens.py

每个场景使用独立浏览器上下文，IndexedDB 从种子态开始，因此截图可重复生成。
"""
import os

from playwright.sync_api import sync_playwright

URL = os.environ.get("SCREENS_URL", "http://localhost:5193/")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "screenshots")
os.makedirs(OUT, exist_ok=True)

results = []


def wait_ready(pg):
    pg.wait_for_selector(".home")
    pg.wait_for_timeout(600)


def enter(pg, title):
    """从首页功能入口进入某作业页"""
    pg.locator(f'.entry:has-text("{title}")').click()
    pg.wait_for_timeout(450)


def scan(pg, code, which=0):
    pg.locator(".scan-input").nth(which).fill(code)
    pg.locator(".scan-btn").nth(which).click()
    pg.wait_for_timeout(420)


def note(pg):
    """当前页面的状态说明：作业页取指导条，其他页取标题"""
    if pg.locator(".me").count():
        return "我的"
    if pg.locator(".home").count():
        return "工作台"
    if pg.locator(".coach-line").count():
        return pg.locator(".coach-line").inner_text().strip()
    if pg.locator(".page-title").count():
        return pg.locator(".page-title").inner_text().strip()
    return "-"


def shot(pg, name, desc):
    pg.screenshot(path=os.path.join(OUT, name))
    results.append((name, desc, note(pg)))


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


def s_home(pg):
    """工作台：概览 + 七个功能入口 + 保质期预警"""


def s_docs(pg):
    """单据中心"""
    enter(pg, "单据中心")


def s_receive(pg):
    """收货：扫物料后待确认数量"""
    enter(pg, "收货入库")
    scan(pg, "SKU:1002002")


def s_pick(pg):
    """拣货：FEFO 批次建议"""
    enter(pg, "拣货出库")
    scan(pg, "SKU:1002003")


def s_count(pg):
    """盘点：明盘录入（显示账面）"""
    enter(pg, "盘点")
    pg.locator("button:has-text('明盘')").click()
    pg.wait_for_timeout(220)
    scan(pg, "SKU:1002005")


def s_move(pg):
    """移库：温层不符拦截"""
    enter(pg, "移库上架")
    pg.locator(".list-row").nth(1).click()
    pg.wait_for_timeout(350)
    scan(pg, "LOC:B-02-01-02", which=1)


def s_stock(pg):
    """库存：全部记录 + 温层/保质期徽章"""
    enter(pg, "库存查询")
    pg.wait_for_timeout(300)


def s_stock_near(pg):
    """库存：按临期筛选"""
    enter(pg, "库存查询")
    pg.locator('.chip:has-text("临期")').click()
    pg.wait_for_timeout(380)


def s_logs(pg):
    """日志：先完成一次收货，再进日志页"""
    enter(pg, "收货入库")
    scan(pg, "SKU:1002002")
    pg.locator("button:has-text('确认收货')").click()
    pg.wait_for_timeout(700)
    pg.locator(".back-btn").click()
    pg.wait_for_timeout(350)
    enter(pg, "作业日志")


def s_me(pg):
    """我的：数据概览与设置"""
    pg.locator('.tab:has-text("我的")').click()
    pg.wait_for_timeout(400)


CASES = [
    ("01-home.png", "工作台 · 概览与功能入口", s_home),
    ("02-docs.png", "单据中心 · 切换作业", s_docs),
    ("03-receive.png", "收货入库 · 待确认数量", s_receive),
    ("04-pick.png", "拣货出库 · FEFO 批次建议", s_pick),
    ("05-count.png", "盘点 · 明盘录入", s_count),
    ("06-move.png", "移库 · 温层不符拦截", s_move),
    ("07-stock.png", "库存查询 · 温层与保质期", s_stock),
    ("08-stock-near.png", "库存查询 · 临期筛选", s_stock_near),
    ("09-logs.png", "作业日志 · 操作时间线", s_logs),
    ("10-me.png", "我的 · 数据与设置", s_me),
]

if __name__ == "__main__":
    with sync_playwright() as pw:
        for name, desc, fn in CASES:
            print(f"capture {name} ...", flush=True)
            run(pw, name, desc, fn)

    print("\n=== 结果 ===")
    for name, desc, fb in results:
        size = os.path.getsize(os.path.join(OUT, name)) // 1024
        print(f"{name:22} {size:4}KB  {desc:24} | {fb}")
