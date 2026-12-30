"""本机单岗位确认与官网交接。只在浏览器里操作，MCP 不接收账号、简历或验证码。"""
from __future__ import annotations

import asyncio
import html
import os
import re
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

from .campus import BEIKE, Rejected, Vacancy, assess, canonical_url, now_cst
from .careers import apply_button, browser_args, navigate, read_open_page

CONFIRM_SECONDS = 180
LOGIN = re.compile(r"^(?:登\s*录|立即登录|登录后投递|注册\s*[/|｜]\s*登录|登录\s*[/|｜]\s*注册|请先登录|登录一下)$")
GATE = re.compile(r"安全验证|人机验证|滑动验证|输入验证码|请完成验证|请先登录")
RECEIPT = re.compile(r"^(?:简历)?(?:已成功投递|投递成功|申请成功|已投递|已申请)[！!。]?$")


def state_dir() -> Path:
    path = Path(os.environ.get("JOB_RADAR_HOME", Path.home() / ".job-radar")).expanduser().resolve()
    if path.is_relative_to(Path(__file__).resolve().parents[2]):
        raise Rejected("本机状态目录必须在源码仓库之外")
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    return path


class Ledger:
    """先占用唯一键再点击。浏览器崩溃或回执不明时也不得自动重复投递。"""
    def __init__(self, path: Path):
        self.path = path

    def connect(self):
        db = sqlite3.connect(self.path, timeout=3)
        db.execute("""CREATE TABLE IF NOT EXISTS applications (
            url TEXT PRIMARY KEY, company TEXT NOT NULL, code TEXT NOT NULL, state TEXT NOT NULL,
            at TEXT NOT NULL, UNIQUE(company, code))""")
        return db

    def get(self, url: str) -> dict | None:
        with closing(self.connect()) as db:
            row = db.execute("SELECT state,at FROM applications WHERE url=?", (canonical_url(url),)).fetchone()
        if not row:
            return None
        return {"state": row[0], "at": row[1], "url": url, "submitted": row[0] == "confirmed",
                "message": ("官网已显示投递回执。" if row[0] == "confirmed" else
                            "已尝试点击官网投递入口，尚无成功回执。请在官网核对，避免重复投递。")}

    def reserve(self, vacancy: Vacancy) -> bool:
        with closing(self.connect()) as db, db:
            cursor = db.execute("INSERT OR IGNORE INTO applications VALUES(?,?,?,?,?)",
                                (vacancy.url, vacancy.company, vacancy.source.code, "unconfirmed", now_cst().isoformat()))
            return cursor.rowcount == 1

    def confirmed(self, url: str):
        with closing(self.connect()) as db, db:
            db.execute("UPDATE applications SET state='confirmed',at=? WHERE url=?",
                       (now_cst().isoformat(), canonical_url(url)))


def review_html(item: Vacancy) -> str:
    # 不让 JD 或其他网页代码进入确认页。禁用远程资源、表单和脚本。
    title, company, code, host, locations, kind, eligibility, conditions = map(html.escape, (
        item.source.title, item.company, item.source.code, urlsplit(item.url).hostname,
        item.source.location, item.kind, item.eligibility, "，".join(item.conditions) or "请以官网完整要求为准",
    ))
    return f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>核对投递 · {company} · {code}</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#f9f7ef;color:#18362d;font:16px/1.7 system-ui,'Microsoft YaHei',sans-serif}}
main{{width:min(640px,89%);margin:7vh auto}}small{{color:#38654f}}h1{{font-size:clamp(23px,4vw,32px);line-height:1.4}}
section{{border-block:1px solid #b9c7bd;padding:12px 0;margin:22px 0}}b{{font-weight:600}}p{{margin:9px 0}}footer{{display:flex;gap:12px;flex-wrap:wrap;margin:26px 0}}button{{cursor:pointer;padding:13px 18px;border:1px solid #b5c5bb;border-radius:6px;font:inherit;color:inherit;background:transparent}}#send{{background:#14543f;color:white;border:1px solid #14543f}}button:focus-visible{{outline:3px solid #bd4d26;outline-offset:3px}}
</style><main><small>本机确认　/　{host}</small>
<h1>{title}</h1><p>{company}　·　{kind}　·　{code}</p>
<section><p><b>办公地点　</b>{locations}</p><p><b>申请资格　</b>{eligibility}</p><p><b>注意事项　</b>{conditions}</p></section>
<p>确认后只点击一次这个岗位的官网投递按钮，可能立即使用该站当前账号和已保存的简历提交。请先在旁边的官网标签页核对账号、简历和意向城市。</p>
<p>如需登录、选简历或补填，仍由你在官网完成。未看到成功回执时，请先查官网投递记录。</p>
<footer><button id="send" type="button">确认投递 · {code}</button><button id="cancel" type="button">取消</button></footer>
<small id="notice">本次确认 3 分钟内有效。关闭此页即放弃本次确认。</small></main></html>"""


async def _has_gate(page) -> bool:
    text = await page.locator("body").inner_text()
    if any(LOGIN.fullmatch(line.strip()) for line in text.splitlines()) or GATE.search(text):
        return True
    for pattern in (LOGIN, GATE):
        if await page.get_by_text(pattern).filter(visible=True).count():
            return True
    return bool(await page.locator("input[type=password]:visible, iframe[src*='captcha']:visible").count())


async def _received(page, item: Vacancy) -> bool:
    """通用成功文案或岗位描述里的字样均不能单独作为投递回执。"""
    if page.is_closed() or page.url != item.url:
        return False
    if not await page.get_by_text(item.source.title, exact=False).filter(visible=True).count():
        return False
    if item.url == BEIKE or item.url.split("/")[2] in {"jobs.bytedance.com", "dcar.jobs.feishu.cn"}:
        if not await page.get_by_text(item.source.code, exact=False).filter(visible=True).count():
            return False
    # 详情下方可能另有推荐岗位。其「已投递」按钮不能作为当前岗位的成功回执。
    if await apply_button(page, item.url).filter(visible=True).count():
        return False
    matches = page.locator('button, [role="dialog"], [role="status"], [role="alert"], [class*="success" i]')
    for element in await matches.filter(has_text=RECEIPT, visible=True).all():
        if RECEIPT.fullmatch((await element.inner_text()).strip()):
            return True
    return False


class ApplicationDesk:
    """一个本机独立浏览器，一次只处理一个明确选择的职位。"""
    def __init__(self, root: Path):
        self.root = root
        self.ledger = Ledger(root / "applications.sqlite")
        self.lock = asyncio.Lock()
        self.driver = self.context = self.page = self.card = None
        self.task: asyncio.Task | None = None
        self.item: Vacancy | None = None
        self.state = "idle"
        self.note = "没有待处理的投递。"

    def _status(self, state: str, note: str) -> dict:
        self.state = state
        self.note = note
        return {"state": state, "message": note, "submitted": state == "confirmed",
                "job": self.item.public() if self.item else None}

    async def _browser(self):
        from playwright.async_api import async_playwright

        if self.context is not None and (self.context.pages or
                                         (self.context.browser and self.context.browser.is_connected())):
            return self.context
        if self.driver is None:
            self.driver = await async_playwright().start()
        self.context = await self.driver.chromium.launch_persistent_context(
            self.root / "employer-browser", locale="zh-CN", accept_downloads=False,
            **browser_args(headless=False))
        self.context.set_default_timeout(8_000)
        return self.context

    async def start(self, url: str) -> dict:
        link = canonical_url(url)
        async with self.lock:
            saved = self.ledger.get(link)
            if saved:
                return saved
            if self.task and not self.task.done():
                if self.item and self.item.url == link:
                    if self.card and not self.card.is_closed():
                        await self.card.bring_to_front()
                    return self._status(self.state, self.note)
                raise Rejected("已有待确认职位，请先处理或取消，再选下一条。")
            if self.page and not self.page.is_closed() and self.state == "unconfirmed":
                raise Rejected("上一条还未取得回执。请先核对官网，结束当前投递窗口后再继续。")
            context = await self._browser()
            if self.page is None or self.page.is_closed():
                self.page = next((p for p in context.pages if p.url == "about:blank"), None) or await context.new_page()
            self.item = None
            self.state = "checking"
            self.item = assess(await navigate(self.page, link))
            await self.page.bring_to_front()
            if await _has_gate(self.page):
                return self._status("login", "请在专用浏览器登录或完成验证，核对简历后对同一链接再调用 apply_job。没有投递。")
            if await _received(self.page, self.item):
                raise Rejected("页面已有投递记录，未再次操作。")
            await apply_button(self.page, link).scroll_into_view_if_needed()
            self.card = await context.new_page()
            await self.card.set_content(review_html(self.item))
            await self.card.evaluate("""() => {
              const buttons = [...document.querySelectorAll("button")];
              const decision = new Promise(resolve => {
                for (const b of buttons) b.addEventListener("click", e => {
                  if (!e.isTrusted || document.visibilityState !== "visible") return;
                  buttons.forEach(el => el.disabled = true);
                  document.querySelector("#notice").textContent =
                    b.id === "send" ? "正在再次核对官网。请勿重复点击。" : "已取消本次投递。";
                  resolve(b.id);
                });
              });
              Object.defineProperty(window, "decision", {value: decision});
            }""")
            await self.card.bring_to_front()
            self.task = asyncio.create_task(self._watch(self.card, self.page, self.item, time.monotonic()))
            return self._status("waiting", "等待你在独立确认页点选这个岗位。未经本机确认不会点击官网按钮。")

    async def _watch(self, card, page, item, opened):
        try:
            decision = await asyncio.wait_for(card.evaluate("() => window.decision"), CONFIRM_SECONDS)
            if card.is_closed() or card.url != "about:blank" or decision != "send":
                self._status("cancelled", "本次投递已取消。")
                return
            if time.monotonic() - opened >= CONFIRM_SECONDS:
                self._status("expired", "确认已过期，未投递。")
                return
            async with self.lock:
                if self.card is not card or self.page is not page or self.item is not item:
                    return
                if page.is_closed() or page.url != item.url or await _has_gate(page):
                    self._status("blocked", "登录、验证或页面状态有变化，未投递。")
                    return
                await page.bring_to_front()
                current = assess(await read_open_page(page, item.url))
                if current.source != item.source or await _received(page, item):
                    self._status("changed", "岗位详情或投递状态已变化，未点击。请重新核对。")
                    return
                button = apply_button(page, item.url)
                # trial 执行可点击性检查，不触发提交，也不强行穿过遮罩或补填表单。
                await button.click(trial=True, timeout=3200)
                if time.monotonic() - opened >= CONFIRM_SECONDS or page.url != item.url or await _has_gate(page):
                    self._status("blocked", "确认过期或页面发生变化，未投递。")
                    return
                # 页面可能在等待遮罩消失时修改岗位或重绘按钮。
                if (await read_open_page(page, item.url) != item.source
                        or time.monotonic() - opened >= CONFIRM_SECONDS):
                    self._status("changed", "核对期间职位有变化或确认已超时，未投递。")
                    return
                if not self.ledger.reserve(item):
                    self._status("duplicate", "本机已有该岗位的投递尝试，未重复操作。")
                    return
                self._status("unconfirmed", "已请求官网投递，正在等待回执。")
                await button.click(timeout=5000)
                # 只点击这一处。后续弹窗、城市选择、简历选择或验证码由本人在官网完成。
                for _ in range(8):
                    await asyncio.sleep(0.45)
                    if await self._check_receipt():
                        return
                    if page.is_closed() or page.url != item.url:
                        break
                self._status("unconfirmed", "请在官网核对下一步。未看到明确回执，未记为成功。")
        except asyncio.CancelledError:
            if self.state == "waiting":
                self._status("cancelled", "本次确认已取消。")
            raise
        except Exception:
            if self.ledger.get(item.url):
                self._status("unconfirmed", "请求结果未知，请先查官网投递记录。")
            elif time.monotonic() - opened >= CONFIRM_SECONDS:
                self._status("expired", "确认已过期，未投递。")
            else:
                self._status("cancelled", "确认页关闭或官网无法安全操作，未投递。")
        finally:
            if not card.is_closed():
                await card.close()

    async def _check_receipt(self):
        if (self.item and self.page and self.state == "unconfirmed"
                and await _received(self.page, self.item)):
            self.ledger.confirmed(self.item.url)
            self._status("confirmed", "官网已显示投递成功。")
        return self.state == "confirmed"

    async def status(self, url: str) -> dict:
        link = canonical_url(url)
        if self.item and self.item.url == link:
            try:
                await self._check_receipt()
            except Exception:
                pass
            return self._status(self.state, self.note)
        return self.ledger.get(link) or {"state": "none", "submitted": False,
                                          "message": "本机没有该职位的投递记录。"}

    async def close(self):
        if self.task and not self.task.done():
            self.task.cancel()
            await asyncio.gather(self.task, return_exceptions=True)
        if self.context:
            await self.context.close()
        if self.driver:
            await self.driver.stop()
        self.context = self.driver = self.item = self.page = self.card = self.task = None
        self._status("idle", "投递窗口已关闭。")
