"""限流、匿名地读取招聘官网。列表仅作线索，每个岗位须重新打开详情。"""
from __future__ import annotations

import asyncio
import json
import os
import re
import sys
from collections import Counter
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import date
from urllib.parse import urlencode

import httpx
from bs4 import BeautifulSoup

from .campus import (
    BEIKE, BEIKE_CODE, BEIKE_TITLE, SKY_POSTS, ZTC, ZTC_FORM,
    Posting, Rejected, Vacancy, assess, canonical_url, compact, now_cst, parse_cities, role_for, shortlist,
)

BYTE = "jobs.bytedance.com"
DCAR = "dcar.jobs.feishu.cn"
BAIDU = "talent.baidu.com"
LINKS = 'a[href*="/campus/position/"][href*="/detail"]'
# 招聘站点现有筛选器中，成都为 CT_22，重庆为 CT_190。最终以详情页工作地点为准。
SEARCHES = (
    (DCAR, "AI产品", ""), (DCAR, "大模型产品", ""), (BYTE, "AI产品", "CT_22"),
    (BYTE, "产品经理", "CT_22"), (BYTE, "AI产品", "CT_190"), (BYTE, "产品经理", "CT_190"),
    (BYTE, "Agent", "CT_22"), (BYTE, "Agent", "CT_190"), (DCAR, "AI应用", "CT_190"),
    (DCAR, "后端", "CT_190"), (BYTE, "后端", "CT_22"), (BYTE, "后端", "CT_190"),
    (BYTE, "大模型算法", "CT_22"), (BYTE, "算法", "CT_190"),
    (BYTE, "AI产品经理", ""), (BYTE, "Agent开发", ""), (BYTE, "检索算法", ""),
)
CLOSED = re.compile(r"已停止招聘|已下线|职位已关闭|岗位已关闭|已结束招聘|招聘已结束|已招满|停止投递|已失效|职位不存在|已过期|暂不可投递|该职位已关闭")
DETAIL_WAIT = 11_000


def _parts(value: str) -> list[str]:
    return [line.strip() for line in value.splitlines() if line.strip()]


def parse_feishu(url: str, text: str, *, enabled: bool) -> Posting:
    url = canonical_url(url)
    lines = _parts(text.split("相关职位", 1)[0])
    if (not enabled or "投递" not in lines or CLOSED.search("\n".join(lines))
            or "职位描述" not in lines or "职位要求" not in lines):
        raise Rejected("未发现可用的官网投递入口")
    desc, req, action = (lines.index(k) for k in ("职位描述", "职位要求", "投递"))
    if not (desc >= 2 and desc < req - 1 and req < action - 1):
        raise Rejected("官网详情结构异常")
    job = re.fullmatch(r"(.*?)职位\s*ID[：:]\s*([A-Za-z\d_-]{3,30})", lines[desc - 1])
    if not job:
        raise Rejected("缺少官网职位编号")
    if url.split("/")[2] == DCAR:
        title = lines[desc - 2]
        # 懂车帝的地点和项目名在同一行，如「北京、杭州、重庆AI车青年」。
        head = re.fullmatch(r"(.+?)(正式|实习|AI车青年|校招|日常实习)", job.group(1))
        if not head:
            raise Rejected("无法核对懂车帝的招聘项目")
        location, campaign = head.groups()
        team = ""
    elif url.split("/")[2] == BYTE and desc >= 6 and not job.group(1):
        title, location, hiring_type, team, project = lines[desc - 6:desc - 1]
        if hiring_type not in {"实习", "正式"}:
            raise Rejected("无法核对招聘类型")
        campaign = hiring_type + " " + project
    else:
        raise Rejected("未确认招聘方")
    return Posting(url, job.group(2), title, location, campaign, "\n".join(lines[desc+1:req]),
                   "\n".join(lines[req+1:action]), team)


async def fetch_ztc(client) -> Posting:
    """网申使用统一表格，既要有官网职位也要有可选的第一志愿。只读，不代填。"""
    pages = []
    for url in (ZTC, ZTC_FORM):
        response = await client.get(url)
        if response.status_code != 200 or str(response.url) != url or len(response.content) > 3_000_000:
            raise Rejected("中兴新云官网或网申表不可用")
        pages.append(BeautifulSoup(response.content.decode("utf-8"), "html.parser"))
    return parse_ztc(*pages)


def parse_ztc(detail, form) -> Posting:
    links = [a.get("href") for a in detail.select("a") if a.get_text(strip=True) == "前往网申"]
    body = re.sub(r"\s+", " ", " ".join(detail.stripped_strings))
    form_text = compact(" ".join(form.stripped_strings))
    if (set(links) != {ZTC_FORM} or not detail.title or "AI产品经理" not in detail.title.get_text()
            or "中兴新云2027届校园招聘网申" not in form_text
            or not re.search("第一意向岗位.{0,350}ai产品经理.{0,350}第二意向岗位", form_text)
            or not re.search("第一意向工作地点.{0,160}成都.{0,160}第二意向工作地点", form_text)
            or "提交" not in form_text or CLOSED.search(form_text)
            or re.search("问卷已结束|问卷停止|已暂停|已达上限|已关闭|停止回收|停止收集|问卷未发布|已满额", form_text)):
        raise Rejected("中兴新云网申表未确认开放该岗位或成都志愿")
    match = re.search(r"CAMPUS RECRUITMENT[^#]{1,45}?AI产品经理 岗位类别 研发 工作城市 (.*?) 招募对象 (.*?) "
                      r"网申截止 (.*?) 前往网申.*?岗位职责 (.*?) 任职资格 (.*?) (?=多数岗位|返回岗位列表)", body)
    if (not match or CLOSED.search(match[0]) or "成都" not in parse_cities(match[1])
            or "2027届应届毕业生" not in compact(match[2])
            or "国内毕业生2027/01/01–2027/06/30" not in compact(match[2])
            or compact(match[3]) != "2026年12月31日"):
        raise Rejected("中兴新云职位或批次已变化")
    return Posting(ZTC, "campus-product-manager", "AI产品经理", match[1],
                   "校园招聘 " + match[2] + " 网申截止 " + match[3], match[4],
                   "\n".join(detail_requirements(detail, match[5])))


def detail_requirements(detail, raw: str) -> list[str]:
    items = [li.get_text(" ", strip=True) for li in detail.select("li")]
    return list(dict.fromkeys(text for text in items if text and text in raw)) or [raw]


def parse_travelsky(url: str, text: str, *, enabled: bool) -> Posting:
    """校招简章只为已逐个核实的岗位提供届别依据。"""
    if canonical_url(url) not in SKY_POSTS or not enabled or CLOSED.search(text):
        raise Rejected("中国航信校招入口不可用")
    code, title, team, location = SKY_POSTS[url]
    lines = _parts(text)
    if ("立即投递" not in lines or title + team not in lines or "校园招聘" not in lines
            or "工作职责" not in lines or "任职要求" not in lines or "航信微招聘" not in lines):
        raise Rejected("中国航信校招页面已变化")
    head, duties, req, end = (lines.index(k) for k in (title + team, "工作职责", "任职要求", "航信微招聘"))
    if not (head + 1 < duties < req - 1 < end - 2
            and "立即投递" in lines[head + 2:duties]
            and lines[head + 1].startswith(location + "硕士研究生及以上")):
        raise Rejected("中国航信岗位地点或资格已变化")
    return Posting(url, code, title, location, "校园招聘",
                   "\n".join(lines[duties+1:req]), "\n".join(lines[req+1:end]), team)


def parse_beike(url: str, text: str, *, enabled: bool) -> Posting:
    """列表中的本科标签与详细要求不同，保留任职资格全文供二次验证。"""
    if canonical_url(url) != BEIKE or not enabled or CLOSED.search(text):
        raise Rejected("贝壳校招入口不可用")
    lines = _parts(text)
    title = f"{BEIKE_TITLE}({BEIKE_CODE})"
    fields = (title, "工作职责", "任职资格", "立即投递")
    if not all(lines.count(key) == 1 for key in fields):
        raise Rejected("贝壳校招详情或编号已变化")
    head, duties, req, end = (lines.index(key) for key in fields)
    header = ["校园招聘", "全职", "四川省·成都市", "本科", "产品类"]
    if lines[head+1:duties] != header or not duties + 1 < req < end - 1:
        raise Rejected("贝壳工作地点、招聘类型或学历标签已变化")
    return Posting(url, BEIKE_CODE, BEIKE_TITLE, header[2], "校园招聘 全职",
                   "\n".join(lines[duties+1:req]), "\n".join(lines[req+1:end]), header[4])


def baidu_html(html: bytes | str) -> tuple[BeautifulSoup, dict]:
    if not html or len(html) > 3_000_000:
        raise Rejected("百度官网响应异常")
    soup = BeautifulSoup(html.decode("utf-8") if isinstance(html, bytes) else html, "html.parser")
    # 只解码页面公开数据，不执行脚本或请求登录接口。保留引号内的 undefined。
    for node in soup.find_all("script"):
        script = node.string or ""
        match = re.search(r"\b__INITIAL_DATA__\s*=\s*", script)
        if not match:
            continue
        raw = re.sub(r'"(?:\\.|[^"\\])*"|\bundefined\b',
                     lambda m: "null" if m[0] == "undefined" else m[0], script[match.end():])
        try:
            payload = json.JSONDecoder().raw_decode(raw)[0]
        except (ValueError, TypeError, RecursionError) as exc:
            raise Rejected("百度官网职位数据不可用") from exc
        if isinstance(payload, dict):
            return soup, payload
    raise Rejected("未读取到百度官网公开数据")


def parse_baidu(url: str, html: bytes | str) -> Posting:
    url = canonical_url(url)
    if url.split("/")[2] != BAIDU:
        raise Rejected("官网与职位不符")
    soup, data = baidu_html(html)
    detail = data.get("detailData") or {}
    item = detail.get("postInfo") or {}
    buttons = [b for b in soup.find_all("button") if b.get_text(strip=True) in ("申请职位", "投递")]
    if detail.get("isValid") is not True or len(buttons) != 1 or item.get("postId") != url.rsplit("/", 1)[1]:
        raise Rejected("百度官网岗位失效或编号不符")
    b = buttons[0]
    if (b.has_attr("disabled") or b.get("aria-disabled") == "true" or
            "disabled" in " ".join(b.get("class", [])) or CLOSED.search(soup.get_text(" ", strip=True))):
        raise Rejected("官网申请按钮已关闭")
    title = (item.get("name") or "").strip()
    match = re.search(r"[（(](J\d+)[)）]$", title)
    if not match:
        raise Rejected("百度职位缺少招聘编号")
    program = item.get("projectType") or ""
    if ("/INTERN/" in url) != ("实习" in program):
        raise Rejected("百度招聘类型冲突")
    return Posting(
        url, match[1], title[:match.start()].strip(), item.get("workPlace") or "", program,
        item.get("workContent") or "", item.get("serviceCondition") or "",
        item.get("postType") or "", (item.get("updateDate") or item.get("publishDate") or "")[:10],
    )


def browser_args(*, headless: bool) -> dict:
    configured = os.environ.get("JOB_RADAR_BROWSER", "").strip()
    channel = configured or ("msedge" if sys.platform == "win32" else "chrome")
    options = {"headless": headless, "args": ["--renderer-process-limit=2"]}
    if channel != "chromium":
        options["channel"] = channel
    if headless:
        options["args"].append("--disable-gpu")
    return options


def apply_button(page, url: str):
    if canonical_url(url) in SKY_POSTS:
        # 顶部吸附条另有一枚同名按钮，只允许职位详情操作区内的主按钮。
        return page.locator('.pos-detail-hd__btns .handle-btn').get_by_role("button", name="立即投递", exact=True)
    if url == BEIKE:
        # 官网把操作区渲染成 div。不要按正文中任意一处的「投递」匹配。
        return page.locator(".phoenix-button > .phoenix-button__wraper--primary > .phoenix-button__content").filter(
            has_text=re.compile(r"^\s*立即投递\s*$"))
    label = "申请职位" if url.split("/")[2] == BAIDU else "投递"
    return page.get_by_role("button", name=label, exact=True)


async def read_open_page(page, url: str) -> Posting:
    """同一校验用于无人登录的官网复核和用户确认前的再次核对。"""
    target = canonical_url(url)
    if canonical_url(page.url) != target:
        raise Rejected("职位已跳转，请重新核实")
    button = apply_button(page, target)
    if (await button.count() != 1 or not await button.is_visible() or not await button.is_enabled()
            or await button.get_attribute("aria-disabled") == "true"):
        raise Rejected("未找到唯一、可用的官方投递按钮")
    if target == BEIKE:
        if await page.title() != "贝壳_校招官网" or await button.evaluate("""el => {
            const wrapper = el.closest('.phoenix-button');
            return !wrapper || !!el.closest('[disabled],[aria-disabled=true],[inert]') ||
                [el, el.parentElement, wrapper].some(e => /disabled|loading/i.test(e.className)
                    || getComputedStyle(e).pointerEvents === 'none');
        }"""):
            raise Rejected("贝壳官网操作暂不可用")
        return parse_beike(target, await page.locator("body").inner_text(), enabled=True)
    if target in SKY_POSTS:
        if (await page.title() != "中国航信招聘" or await button.get_attribute("title") != "立即投递"
                or "deliver" not in (await button.get_attribute("class") or "").split()):
            raise Rejected("中国航信职位或按钮状态异常")
        return parse_travelsky(target, await page.locator("body").inner_text(), enabled=True)
    if target.split("/")[2] == BAIDU:
        return parse_baidu(target, await page.content())
    return parse_feishu(target, await page.locator("body").inner_text(), enabled=True)


async def navigate(page, url: str) -> Posting:
    url = canonical_url(url)
    response = await page.goto(url, wait_until="domcontentloaded", timeout=22_000)
    if not response or response.status != 200:
        raise Rejected("招聘官网暂不可访问")
    await apply_button(page, url).first.wait_for(state="visible", timeout=DETAIL_WAIT)
    if url.split("/")[2] == BAIDU:
        # 部分环境只会短暂显示首屏内容，随后跳到空白页。必须核实可操作的页面。
        await asyncio.sleep(1.6)
    return await read_open_page(page, url)


async def _lite(route):
    if route.request.resource_type in {"image", "media", "font"}:
        await route.abort()
    else:
        await route.continue_()


@asynccontextmanager
async def research_page():
    from playwright.async_api import async_playwright
    async with async_playwright() as api:
        browser = await api.chromium.launch(**browser_args(headless=True))
        try:
            page = await browser.new_page(locale="zh-CN", viewport={"width": 1280, "height": 800})
            page.set_default_timeout(DETAIL_WAIT)
            await page.route("**/*", _lite)
            yield page
        finally:
            await browser.close()


async def _read_baidu(client, url):
    response = await client.get(url)
    if response.status_code != 200 or response.url.host != BAIDU:
        raise Rejected("百度招聘官网暂不可用")
    return response.content


async def verify(url: str) -> Vacancy:
    url = canonical_url(url)
    if url == ZTC:
        async with httpx.AsyncClient(timeout=15, follow_redirects=False) as client:
            return assess(await fetch_ztc(client))
    async with research_page() as page:
        return assess(await navigate(page, url))


@dataclass
class Scan:
    candidates: int = 0
    pages: int = 0
    fetched: int = 0
    accepted: list[Vacancy] = field(default_factory=list)
    problems: Counter = field(default_factory=Counter)
    rejected: Counter = field(default_factory=Counter)

    def select(self, limit: int = 8, excluded=()) -> list[Vacancy]:
        return shortlist([j for j in self.accepted if j.company not in excluded], limit)


async def _feishu_candidates(page, host: str, keyword: str, region: str) -> list[str]:
    query = urlencode(dict(keywords=keyword, location=region, current=1, limit=10))
    response = await page.goto(f"https://{host}/campus/position?{query}", wait_until="domcontentloaded",
                               timeout=20_000)
    if not response or response.status != 200 or not page.url.startswith(f"https://{host}/campus/position?"):
        raise Rejected("职位列表不可用")
    cards = page.locator(LINKS)
    # 等待实际列表或明确的空结果，骨架屏不算空结果。
    # 初次渲染时标题始终显示“开启新的工作（0）”，不能把它当作空列表。
    nothing = page.get_by_text(re.compile(r"^(?:暂无(?:相关)?(?:职位|搜索结果|结果|数据|岗位).*|未找到相关职位.*)$"))
    await cards.first.or_(nothing.first).first.wait_for(state="visible", timeout=9_000)
    entries = await cards.evaluate_all("els => els.slice(0, 12).map(a => [a.href.split('?')[0], a.innerText])")
    ordered = []
    for href, body in entries:
        parts = _parts(body)
        if not parts or not role_for(parts[0]):
            continue
        try:
            if canonical_url(href).split("/")[2] != host:
                continue
        except Rejected:
            continue
        subtitle = parts[1] if len(parts) > 1 else ""
        if "客户端" in subtitle or ("算法" in subtitle and "算法" not in parts[0]):
            continue
        # 优先看城市直招与目标届别。详情仍独立查地点、要求及投递状态。
        rank = (not any(c in subtitle for c in ("成都", "重庆")),
                "算法" in keyword and "算法" not in parts[0],
                "2027" not in body and "ByteIntern" not in subtitle,
                not any(s in parts[0] for s in ("交易", "经营", "飞书", "产品经理", "大语言模型")))
        ordered.append((rank, href))
    return [href for _, href in sorted(ordered, key=lambda x: x[0])]


async def _baidu_candidates(client, recruit: str) -> list[str]:
    path = "https://talent.baidu.com/jobs/list?recruitType=" + recruit
    _, payload = baidu_html(await _read_baidu(client, path))
    listing = payload["listData"]
    if listing["recruitType"] != recruit:
        raise Rejected("百度列表类型不符")
    result = []
    for post in listing["listDetailData"]:
        if not parse_cities(post.get("workPlace", "")):
            continue
        if not role_for(post.get("name", ""), post.get("workContent", ""), post.get("postType", "")):
            continue
        url = f"https://talent.baidu.com/jobs/detail/{recruit}/" + post["postId"]
        result.append(canonical_url(url))
    return result


async def collect(*, max_reviews: int = 30, urls: list[str] | None = None) -> Scan:
    """每次仅一个浏览器标签、串行请求。指定 urls 时只复核这批链接。"""
    if urls is not None:
        urls = list(dict.fromkeys(canonical_url(u) for u in urls))
    scan = Scan()
    queue: list[str] = [BEIKE, *SKY_POSTS] if urls is None else list(urls)
    reviewed: set[str] = set()

    async def review(url, fetch):
        if url in reviewed or len(reviewed) >= max_reviews:
            return
        reviewed.add(url)
        try:
            post = await fetch()
            scan.fetched += 1
            scan.accepted.append(assess(post))
        except Rejected as exc:
            scan.rejected[str(exc)] += 1
        except Exception:
            scan.problems[url.split("/")[2]] += 1
        await asyncio.sleep(0.35)

    # 为详情更新的官网预留名额，即便其中一个搜索站点不可用，其他来源仍能交付。
    if (urls is None or ZTC in queue) and now_cst().date() <= date(2026, 12, 31):
        async with httpx.AsyncClient(timeout=15, follow_redirects=False) as client:
            await review(ZTC, lambda: fetch_ztc(client))
    queue = [u for u in queue if u != ZTC]
    if urls is not None and not queue:
        scan.candidates = len(urls)
        return scan
    supplemental = []
    if urls is None:
        async with httpx.AsyncClient(timeout=13, follow_redirects=False) as client:
            for recruit in ("INTERN", "GRADUATE"):
                try:
                    found = await _baidu_candidates(client, recruit)
                    scan.pages += 1
                    supplemental.extend(found[:2])
                except Exception:
                    scan.problems[BAIDU] += 1
                await asyncio.sleep(0.4)
    try:
        async with research_page() as page:
            if urls is None:
                extra = []
                for host, phrase, location in SEARCHES:
                    try:
                        found = await _feishu_candidates(page, host, phrase, location)
                        scan.pages += 1
                    except Exception:
                        scan.problems[host] += 1
                        continue
                    fresh = [u for u in found if u not in queue]
                    cap = 3 if location and phrase in ("Agent", "后端", "AI产品") else 2
                    if not location and host == BYTE and phrase != "AI产品经理":
                        cap = 1
                    queue.extend(fresh[:cap])
                    extra.extend(fresh[cap:])
                    await asyncio.sleep(0.45)
                queue.extend(supplemental)
                queue.extend(extra)
            for url in dict.fromkeys(queue):
                await review(url, lambda u=url: navigate(page, u))
    except Exception:
        scan.problems["browser"] += 1
    scan.candidates = len(reviewed.union(queue))
    return scan
