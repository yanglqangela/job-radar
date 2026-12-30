"""只用合成岗位。浏览器上下文在首次导航前拦截所有网络请求。"""
import asyncio
import json
from io import BytesIO
from types import SimpleNamespace
from dataclasses import replace
from pathlib import Path
import os
import sys

import pytest

from pipeline.application import ApplicationDesk, Ledger, review_html
from pipeline.campus import Posting, Rejected, assess
from pipeline.careers import browser_args

URL = "https://jobs.bytedance.com/campus/position/7000000000000000001/detail"
P = Posting(URL, "A20270", "后端开发工程师", "成都", "正式 2027届校园招聘",
            "开发订单服务。", "2027届，熟悉 Java。", "研发 - 后端")


def test_reservation_survives_restart_and_no_driver_for_duplicate(tmp_path):
    p = tmp_path / "test.sqlite"
    assert Ledger(p).reserve(assess(P))
    assert not Ledger(p).reserve(assess(P))
    assert not Ledger(p).reserve(assess(replace(P, url=URL.replace("001/", "002/"))))
    assert Ledger(p).get(URL)["submitted"] is False
    assert asyncio.run(ApplicationDesk(tmp_path).status(URL))["state"] == "none"
    Ledger(p).confirmed(URL)
    assert Ledger(p).get(URL)["submitted"] is True


def test_render_escapes_hostile_titles_and_never_loads_remote_content():
    malicious = replace(P, title='后端开发<img src=x onerror="alert(1)">')
    html = review_html(assess(malicious))
    assert "&lt;img" in html and "<img" not in html and "default-src 'none'" in html


@pytest.mark.skipif(os.environ.get("JOB_RADAR_MOCK_BROWSER") != "1", reason="opt-in isolated browser")
def test_beike_control_and_sky_header_are_verified_without_clicks():
    api = pytest.importorskip("playwright.async_api")
    from datetime import datetime
    from pipeline.campus import BEIKE, CST, TRAVELSKY_PM
    from pipeline.careers import read_open_page

    async def run():
        fixtures = {
            BEIKE: """<title>贝壳_校招官网</title>AI产品经理（成都）【2027届秋招】(J73294)<br>
            校园招聘<br>全职<br>四川省·成都市<br>本科<br>产品类<br>工作职责<br>
            1、用 Agent 做智能分流和人机协作。<br>任职资格<br>硕士及以上学历，毕业时间：2026年9月-2027年8月
            <div class="phoenix-button"><div class="phoenix-button__wraper--primary">
            <div class="phoenix-button__content">立即投递</div></div></div>""",
            TRAVELSKY_PM: """<title>中国航信招聘</title>校园招聘<br>产品助理（AI方向）<br>
            <button>立即投递</button><br>产品助理（AI方向）业务类<br>北京市-顺义区硕士研究生及以上
            <div class="pos-detail-hd__btns"><div class="handle-btn">
            <button title="立即投递" class="deliver">立即投递</button></div></div>
            工作职责<br>1.参与 AI 产品 POC。<br>任职要求<br>硕士研究生及以上学历，熟悉 Agent。<br>航信微招聘""",
        }

        async def intercept(route):
            if route.request.url not in fixtures:
                return await route.abort()
            await route.fulfill(content_type="text/html; charset=UTF-8", body=fixtures[route.request.url])

        async with api.async_playwright() as driver:
            browser = await driver.chromium.launch(**browser_args(headless=True))
            try:
                page = await browser.new_page(service_workers="block")
                await page.route("**/*", intercept)
                await page.goto(BEIKE)
                item = assess(await read_open_page(page, BEIKE), now=datetime(2026, 12, 30, tzinfo=CST))
                assert "硕士及以上" in review_html(item)
                wrapper = page.locator(".phoenix-button")
                for attr, val in (("aria-disabled", "true"), ("style", "pointer-events:none"),
                                  ("class", "phoenix-button is-disabled")):
                    await wrapper.evaluate("(el, args) => el.setAttribute(...args)", [attr, val])
                    with pytest.raises(Rejected):
                        await read_open_page(page, BEIKE)
                    await page.reload()
                await wrapper.evaluate("el => el.after(el.cloneNode(true))")
                with pytest.raises(Rejected):
                    await read_open_page(page, BEIKE)
                await page.goto(TRAVELSKY_PM)
                post = await read_open_page(page, TRAVELSKY_PM)
                assert post.location == "北京市-顺义区"
                await page.locator(".handle-btn button").evaluate("el => el.disabled = true")
                with pytest.raises(Rejected):
                    await read_open_page(page, TRAVELSKY_PM)
            finally:
                await browser.close()

    asyncio.run(run())


def test_catalog_ignores_workspace_notifications_until_a_real_tool_call(monkeypatch):
    from radar_stdio import serve_catalog

    client_info = {"name": "test", "version": "1"}
    def request(method, rid=None, params=None):
        msg = {"jsonrpc": "2.0", "method": method, "params": params or {}}
        if rid is not None:
            msg["id"] = rid
        return json.dumps(msg).encode() + b"\n"

    init = request("initialize", 1, {"protocolVersion": "2025-06-18", "clientInfo": client_info, "capabilities": {}})
    ready = request("notifications/initialized")
    first = request("tools/call", 6, {"name": "list_jobs", "arguments": {}})
    data = BytesIO(b"\n" + init + ready + request("notifications/roots/list_changed") + request("tools/list", 2)
                   + request("resources/list", 3) + request("ping", 4) + request("no/such/method", 5)
                   + first + request("ping", 7))
    result = BytesIO()
    with monkeypatch.context() as m:
        m.setattr(sys, "stdin", SimpleNamespace(buffer=data))
        m.setattr(sys, "stdout", SimpleNamespace(buffer=result))
        assert serve_catalog() == ([init, ready], first)
    assert data.readline() == request("ping", 7)
    rows = [json.loads(line) for line in result.getvalue().splitlines()]
    assert [r["id"] for r in rows] == [1, 2, 3, 4, 5]
    assert rows[0]["result"]["protocolVersion"] == "2025-06-18"
    assert len(rows[1]["result"]["tools"]) == 6
    assert rows[2]["result"] == {"resources": []}
    assert rows[4]["error"]["code"] == -32601


def test_catalog_is_generated_from_exact_tool_schema():
    pytest.importorskip("mcp")
    from radar_stdio import build_catalog
    catalog = Path(__file__).resolve().parents[1] / "scripts/job-radar-tools.json"
    assert json.loads(catalog.read_text(encoding="utf-8")) == asyncio.run(build_catalog())


@pytest.mark.parametrize("name", ["apply_mcp.py", "radar_stdio.py"])
def test_stdio_tool_surface(tmp_path, name):
    pytest.importorskip("mcp")
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client

    async def run():
        file = Path(__file__).resolve().parents[1] / "scripts" / name
        params = StdioServerParameters(
            command=sys.executable, args=["-E", "-s", "-B", "-u", "-X", "utf8", str(file)],
            env={"JOB_RADAR_HOME": str(tmp_path)},
        )
        async with stdio_client(params) as (read, write):
            async with ClientSession(read, write) as client:
                await client.initialize()
                tools = {t.name: t for t in (await client.list_tools()).tools}
                assert set(tools) == {"refresh_jobs", "list_jobs", "check_job", "apply_job",
                                      "application_status", "close_application"}
                tool = tools["apply_job"]
                assert tool.annotations.destructiveHint
                assert set(tool.inputSchema["properties"]) == {"url"}
                await client.send_ping()
                assert (await client.list_resources()).resources == []
                assert (await client.list_resource_templates()).resourceTemplates == []
                assert (await client.list_prompts()).prompts == []
                fresh = await client.call_tool("list_jobs", {})
                assert not fresh.isError and fresh.structuredContent["jobs"] == []
                assert tools == {t.name: t for t in (await client.list_tools()).tools}
                bad = await client.call_tool("apply_job", {"url": "https://example.invalid/"})
                assert not bad.isError and bad.structuredContent["state"] == "blocked"
                forged = await client.call_tool("apply_job", {"url":"https://example.invalid/", "confirm": True})
                assert forged.isError or not forged.structuredContent["submitted"]
                assert not (tmp_path / "employer-browser").exists()
    asyncio.run(run())


@pytest.mark.skipif(os.environ.get("JOB_RADAR_MOCK_BROWSER") != "1", reason="opt-in isolated browser")
def test_one_click_never_auto_retries_or_assumes_success(tmp_path, monkeypatch):
    api = pytest.importorskip("playwright.async_api")
    import pipeline.application as module

    async def run():
        responses = {}
        requests = []
        async def route_handler(route):
            # 不使用 route.continue_ 或真实站点。只允许本地 fixture。
            url = route.request.url
            requests.append(url)
            if url not in responses:
                await route.abort()
                return
            policy = responses[url]
            data = "<br>".join([
                "首页", "登录" if policy == "login" else "个人中心", P.title, P.location,
                "正式", "研发 - 后端", "2027届校园招聘", "职位 ID：A20270" + policy,
                "职位描述", P.duties, "职位要求", P.requirements,
            ])
            script = """window.sent=0;
                document.querySelector('button').onclick=event=>{
                  window.sent++;
                  if (document.body.dataset.mode==='ok') event.target.textContent='已投递'
                  if (document.body.dataset.mode==='neutral') document.body.insertAdjacentHTML('beforeend','<h2>相关职位</h2><button>已投递</button>')
                }"""
            await route.fulfill(content_type="text/html; charset=UTF-8",
                                body=f'<!doctype html><body data-mode="{policy}">{data}<br>'
                                     f'<button>投递</button><script>{script}</script></body>')

        async with api.async_playwright() as driver:
            browser = await driver.chromium.launch(**browser_args(headless=True))
            try:
                context = await browser.new_context(service_workers="block")
                await context.route("**/*", route_handler)
                for i, mode in enumerate(("login", "cancel", "changed", "ok", "neutral", "closed", "verify", "expire"), 1):
                    root = tmp_path / mode
                    root.mkdir()
                    desk = ApplicationDesk(root)
                    desk.context = context
                    url = URL.replace("001/", f"00{i}/")
                    responses[url] = mode
                    try:
                        with pytest.raises(Rejected):
                            await desk.start("file:///not-allowed")
                        if mode == "expire":
                            monkeypatch.setattr(module, "CONFIRM_SECONDS", .55)
                        result = await desk.start(url)
                        assert desk.driver is None
                        assert not result["submitted"]
                        page = desk.page
                        if mode == "login":
                            assert result["state"] == "login" and not desk.task
                        else:
                            assert result["state"] == "waiting"
                            card = desk.card
                            assert (await desk.start(url))["state"] == "waiting"
                            assert desk.card == card
                            await card.evaluate("document.getElementById('send').click()")
                            assert await card.locator("#send").is_enabled()
                            assert await page.evaluate("sent") == 0
                            if mode == "changed":
                                await page.evaluate("""document.body.innerHTML = document.body.innerHTML.replace('成都','深圳')""")
                            if mode == "verify":
                                await page.evaluate("""document.body.insertAdjacentHTML('afterbegin','<p>请完成验证</p>')""")
                            if mode == "closed":
                                await card.close()
                            elif mode != "expire":
                                await card.locator("#cancel" if mode == "cancel" else "#send").click(timeout=2000)
                            await asyncio.wait_for(desk.task, timeout=13)
                        state = await desk.status(url)
                        sent = await page.evaluate("sent")
                        if mode in ("ok", "neutral"):
                            assert sent == 1, state
                            assert state["submitted"] == (mode == "ok")
                            assert state["state"] == ("confirmed" if mode == "ok" else "unconfirmed")
                            assert (await desk.start(url))["state"] == state["state"]
                            assert await page.evaluate("sent") == 1
                        else:
                            assert not sent and not state["submitted"] and not desk.ledger.get(url), state
                            if mode == "expire":
                                assert state["state"] == "expired"
                    finally:
                        if desk.task and not desk.task.done():
                            desk.task.cancel()
                            await asyncio.gather(desk.task, return_exceptions=True)
                        for tab in context.pages:
                            await tab.close()
                assert set(requests) <= set(responses)
                await context.close()
            finally:
                await browser.close()
    asyncio.run(run())
