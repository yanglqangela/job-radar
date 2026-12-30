from dataclasses import replace
from datetime import datetime, timedelta
import json
from unittest.mock import Mock

import pytest

from campus_jobs import build_digest, stage
from daily_jobs import coarse_filter
from pipeline.campus import (
    CST, Posting, Rejected, assess, canonical_url, now_cst, parse_cities, role_for, shortlist, to_job,
)
from pipeline.careers import Scan, parse_baidu, parse_feishu
from pipeline.digest import new_digest

URL = "https://jobs.bytedance.com/campus/position/7000000000000000001/detail"
DCAR = URL.replace("jobs.bytedance.com", "dcar.jobs.feishu.cn")
BAIDU = "https://talent.baidu.com/jobs/detail/INTERN/10000000-abcd-1234-abcd-123456789abc"
WHEN = datetime(2026, 12, 29, 9, tzinfo=CST)
P = Posting(URL, "A20270", "后端开发工程师", "成都、上海、杭州", "正式 2027届校园招聘",
            "1、开发订单服务和支付接口。", "本科及以上，熟悉 Java 和 MySQL。", "研发 - 后端")


@pytest.mark.parametrize("url", [
    URL + "?code=2", URL + "#callback", URL + "/../../", URL.replace("https", "http"),
    URL.replace("jobs.bytedance.com", "jobs.bytedance.com.evil.invalid"),
    URL.replace("jobs.bytedance.com", "jobs.bytedance.com@evil.invalid"),
    "https://jobs.bytedance.com/campus/position", "file:///tmp/job", "https://127.0.0.1/",
    "https://unverified.jobs.feishu.cn/campus/position/7000000000000000001/detail",
    URL.replace("700", "７００"), URL + "\n", BAIDU.replace("INTERN", "SOCIAL"),
])
def test_only_supported_official_detail_pages(url):
    with pytest.raises(Rejected):
        canonical_url(url)


@pytest.mark.parametrize("changes", [
    {"location": "杭州", "duties": "合作团队分布在北京和成都"},
    {"location": "成都以外"}, {"location": "不限"}, {"requirements": ""},
    {"title": "芯片后端开发"}, {"title": "Java后端培训招生班"},
    {"title": "AI产品经理", "department": "销售", "duties": "销售AI产品"},
    {"title": "AI产品运营实习生"}, {"title": "智能汽车-JAVA开发工程师", "duties": "汽车端"},
    {"title": "Agent开发工程师", "department": "研发 - 客户端", "duties": "Agent开发"},
    {"title": "Agent算法工程师"}, {"title": "大模型产品经理", "duties": "客户拜访"},
    {"title": "研发工程师", "duties": "相关职位有后端、AI产品和Agent"},
    {"campaign": "2028届校园招聘"}, {"campaign": "2026届春招"},
    {"title": "后端开发工程师 2027 届", "requirements": "面向 2026 届毕业生"},
    {"campaign": "实习 日常实习", "requirements": "在读学生，2028 年 6 月毕业"},
    {"campaign": "实习", "requirements": "只限 2026 届毕业生"},
    {"campaign": "正式 校招"}, {"campaign": "社招 2027届"},
    {"campaign": "实习", "requirements": "能实习三个月"},
    {"campaign": "正式 2027届", "requirements": "要求2年以上相关工作经验"},
    {"campaign": "2027届", "requirements": "需三年开发工作经验"},
    {"campaign": "2027届", "requirements": "仅限博士在读"},
    {"campaign": "2027届", "requirements": "报名截止时间：2026年12月20日"},
    {"campaign": "已下线 2027届"}, {"updated": "2026-01-01"}, {"updated": "2027-01-01"},
])
def test_rejects_wrong_direction_year_location_or_closed(changes):
    with pytest.raises(Rejected):
        assess(replace(P, **changes), now=WHEN)


def test_only_the_actual_details_count():
    txt = """首页
社会招聘
登录
技术产品经理（智能经营Agent方向）
北京、成都、杭州
正式
产品 - 产品经理
2027届校园招聘
职位 ID：A1122
职位描述
用 Agent 做门店经营诊断
职位要求
2027届本科及以上，熟悉SQL
投递
相关职位
后端开发
重庆
已下线
"""
    job = assess(parse_feishu(URL, txt, enabled=True))
    assert job.role == "AI 产品" and job.kind == "2027 届校招"
    assert job.cities == ("成都", "北京") and "重庆" not in job.source.requirements
    assert job.source.code == "A1122" and "SQL" in job.skills
    with pytest.raises(Rejected):
        parse_feishu(URL, txt, enabled=False)
    with pytest.raises(Rejected):
        parse_feishu(URL, txt.replace("投递", "已下线"), enabled=True)


def test_dcar_compact_header_and_daily_internship():
    text = """首页
AI应用研发工程师（2027届校招）
北京、杭州、重庆AI车青年职位 ID：A1024
职位描述
主导Agent工程架构设计与实现
职位要求
2027届本科及以上，熟悉Node.js
投递"""
    job = assess(parse_feishu(DCAR, text, enabled=True))
    assert (job.company, job.cities, job.role) == ("懂车帝", ("重庆", "北京"), "Agent 开发")
    intern = assess(replace(P, campaign="实习 日常实习", requirements="本科及以上在读，每周至少4天，可实习3个月。"))
    assert intern.kind == "实习" and "未限定" in intern.eligibility
    assert intern.conditions == ("每周至少4天", "可实习3个月")
    assert parse_cities("四川省绵阳市、广州市、深圳市、杭州市") == ("绵阳", "广州", "深圳")
    assert role_for("AI产品研发", "模型开发") == ""


def test_baidu_checks_source_id_open_state_dates_and_button():
    sample = {"detailData": {"isValid": True, "postInfo": {
        "postId": BAIDU.rsplit("/", 1)[-1], "name": "AI Agent 应用开发实习生（J108068）",
        "workPlace": "北京市", "projectType": "日常实习项目", "workContent": "Agent 开发 undefined",
        "serviceCondition": "在读学生，熟悉 Python", "postType": "技术", "updateDate": "2026-12-23",
    }}}
    def render():
        return ('<script>window.__INITIAL_DATA__ = ' + json.dumps(sample) +
                ';</script><button><span>申请职位</span></button>')

    post = parse_baidu(BAIDU, render())
    assert post.duties.endswith("undefined") and assess(post, now=WHEN).kind == "实习"
    with pytest.raises(Rejected):
        parse_baidu(BAIDU, render().replace("<button>", "<button disabled>"))
    with pytest.raises(Rejected):
        parse_baidu(BAIDU[:-1] + "d", render())
    sample["detailData"]["isValid"] = False
    with pytest.raises(Rejected):
        parse_baidu(BAIDU, render())


def test_priority_dedupe_and_non_matching_filters():
    outside = assess(replace(P, code="XXXX", url=URL.replace("001/", "003/"), location="深圳"))
    primary = assess(P)
    other = assess(replace(P, url=DCAR, code="QQQQ", location="重庆", title="AI产品经理",
                           duties="AI应用的需求设计", department="产品"))
    choices = shortlist([outside, primary, primary, other], 8)
    assert len(choices) == 2 and all(x.local for x in choices)
    assert {x.role for x in choices} == {"后端开发", "AI 产品"}
    llm = Mock()
    llm.chat_json.return_value = {"keep": []}
    assert coarse_filter(llm, "后端", "成都", [{"title": "销售"}]) == []


def test_new_run_uses_only_rechecked_jobs_and_keeps_marks():
    now = now_cst()
    one = assess(P, now=now)
    saved = to_job(one)
    saved["firstSeenAt"] = "2026-10-01T00:00:00+08:00"
    saved["pushed"] = True
    day = now.date().isoformat()
    digest = new_digest(day)
    digest["jobs"] = [saved, {**saved, "id": "another"}]
    payload = stage(Scan(pages=1, candidates=1, fetched=1, accepted=[one]))
    digest, meta = build_digest(payload, digest, {}, now_cst())
    assert digest["run"]["activeIds"] == [saved["id"]]
    assert digest["jobs"][0]["firstSeenAt"].startswith("2026-10") and digest["jobs"][0]["pushed"]
    assert "jobs" not in meta and meta["newJobs"] == 0
    assert digest["run"]["counts"]["pushed"] == 0
    digest, _ = build_digest(payload, digest, {"excludeCompanies":["字节跳动"]}, now_cst())
    assert digest["run"]["activeIds"] == [] and len(digest["jobs"]) == 2
    with pytest.raises(Rejected):
        build_digest(payload, digest, {}, now + timedelta(hours=2))
    with pytest.raises(Rejected):
        build_digest(stage(Scan()), digest, {}, now_cst())


def test_role_mix_prefers_ai_product_and_then_agent_with_sichuan_first():
    from collections import Counter
    from pipeline.campus import ROLES
    items = []
    for idx, (title, duties) in enumerate([
        ("AI产品经理", "设计智能体产品，优化AI服务。"),
        ("Agent开发工程师", "编排Agent工具调用。"),
        ("后端工程师", "开发订单和交易。"),
        ("检索算法工程师", "训练检索模型，优化召回率。"),
    ]):
        for pos in range(6):
            city = "成都" if pos == 5 else "上海"
            source = replace(P, code=f"X{idx}{pos}", location=city, title=f"{title} - {pos}",
                             department="", url=URL.replace("001/", f"0{idx}{pos}/"), duties=duties)
            items.append(assess(source, now=WHEN))
    result = shortlist(items, 8)
    assert Counter(r.role for r in result) == dict(zip(ROLES, (4, 2, 1, 1)))
    assert [r.role for r in result] == [ROLES[0]] * 4 + [ROLES[1]] * 2 + list(ROLES[2:])
    assert result[0].cities == result[4].cities == ("成都",)
    assert len(shortlist(items, 9, role="算法")) == 6
    assert all(r.role == "AI 产品" for r in shortlist(items, 5, role="AI 产品"))
    assert len(shortlist(items[12:], 8)) == 2
    assert len(shortlist(items[:1], 8)) == 1
    assert not shortlist(items, 0)
    assert shortlist(items, 1)[0].role == "AI 产品"


@pytest.mark.parametrize("title,duties", [
    ("算法工程师", "研究区块链应用"),
    ("大模型算法工程师（自动驾驶）", "训练大模型"),
    ("高级工程师-搜索算法工程师", "训练搜索模型"),
    ("智能体算法实习生", "负责客服运营"),
    ("区块链产品经理Blockchain", "探索AI业务"),
    ("Agent产品运营", "制作短视频"),
])
def test_algorithm_and_product_scope(title, duties):
    assert not role_for(title, duties)


def test_travelsky_cohort_is_limited_to_one_verified_branch_post():
    from pipeline.campus import TRAVELSKY, TRAVELSKY_COHORT
    from pipeline.careers import parse_travelsky
    source = """校园招聘
开发工程师
立即投递
开发工程师技术类
重庆市-渝北区硕士研究生及以上招聘若干人
立即投递
工作职责
1、Java 后端与 RAG
任职要求
1、硕士研究生及以上学历应届生
航信微招聘"""
    post = parse_travelsky(TRAVELSKY, source, enabled=True)
    result = assess(post, now=WHEN)
    assert result.role == "后端开发" and result.cities == ("重庆",)
    assert result.public()["cohortSource"] == TRAVELSKY_COHORT
    assert "简章" in result.eligibility and "硕士" in result.eligibility
    assert to_job(result)["campus"]["cohortSource"] == TRAVELSKY_COHORT
    with pytest.raises(Rejected):
        parse_travelsky(TRAVELSKY, source, enabled=False)
    with pytest.raises(Rejected):
        parse_travelsky(TRAVELSKY, source.replace("重庆", "成都"), enabled=True)
    with pytest.raises(Rejected):
        parse_travelsky(TRAVELSKY.replace("6aead", "7aead"), source, enabled=True)
    with pytest.raises(Rejected):
        assess(replace(post, requirements="2028届硕士研究生及以上学历应届生"), now=WHEN)
    with pytest.raises(Rejected):
        assess(post, now=WHEN.replace(year=2027, month=7))


def test_two_travelsky_roles_do_not_share_location_or_digest_id():
    from pipeline.campus import TRAVELSKY, TRAVELSKY_PM, TRAVELSKY_COHORT
    from pipeline.careers import parse_travelsky

    sample = """校园招聘
产品助理（AI方向）业务类
北京市-顺义区硕士研究生及以上招聘若干人
立即投递
工作职责
1.设计 AI 产品 POC，参与投标。
任职要求
1.硕士研究生及以上学历，独立使用 Agent 开发 Demo。
航信微招聘"""
    branch = (sample.replace("产品助理（AI方向）业务类", "开发工程师技术类")
              .replace("北京市-顺义区", "重庆市-渝北区").replace("设计 AI 产品 POC", "实现 Java 后端")
              .replace("及以上学历，", "及以上学历应届生，"))
    product = assess(parse_travelsky(TRAVELSKY_PM, sample, enabled=True), now=WHEN)
    dev = assess(parse_travelsky(TRAVELSKY, branch, enabled=True), now=WHEN)
    assert product.role == "AI 产品" and product.cities == ("北京",)
    assert "每家单位每次限投一个职位" in product.conditions
    assert to_job(product)["campus"]["cohortSource"] == TRAVELSKY_COHORT
    assert to_job(product)["id"] != to_job(dev)["id"]
    data = stage(Scan(fetched=2, accepted=[product, dev]))
    data["preparedAt"] = WHEN.isoformat()
    digest, _ = build_digest(data, new_digest(WHEN.date().isoformat()), {}, WHEN)
    assert len(digest["run"]["activeIds"]) == 2
    for url, data in ((TRAVELSKY, sample), (TRAVELSKY_PM, branch),
                      (TRAVELSKY_PM, sample.replace("顺义区", "通州区")),
                      (TRAVELSKY_PM, sample.replace("校园招聘", "社会招聘"))):
        with pytest.raises(Rejected):
            parse_travelsky(url, data, enabled=True)


def test_beike_exact_role_and_stricter_requirement_beat_listing_tag():
    from pipeline.campus import BEIKE, BEIKE_CODE
    from pipeline.careers import parse_beike

    page = """应届生招聘
AI产品经理（成都）【2027届秋招】(J73294)
校园招聘
全职
四川省·成都市
本科
产品类
工作职责
1、用 Agent 做智能分流，设计人机协作。
任职资格
1、硕士及以上学历，毕业时间：2026年9月-2027年8月，专业不限。
立即投递
收藏"""
    entry = parse_beike(BEIKE, page, enabled=True)
    result = assess(entry, now=WHEN)
    assert (result.source.code, result.role, result.cities) == (BEIKE_CODE, "AI 产品", ("成都",))
    assert "硕士" in result.eligibility and "本科标签" in result.conditions[0]
    assert "海外站" in result.case and "漏分" in result.tip
    assert to_job(result)["applyUrl"] == BEIKE
    assert parse_cities("四川省·成都市、北京市-顺义区") == ("成都", "北京")
    assert not parse_cities("成都市以外、北京市-未知")
    with pytest.raises(Rejected):
        parse_beike(BEIKE, page, enabled=False)
    for wrong in (BEIKE + "&next=1", BEIKE.replace("c27c", "d27c"), BEIKE.replace("campus.", "")):
        with pytest.raises(Rejected):
            canonical_url(wrong)
    for old, new in (("J73294", "J73497"), ("成都市", "德阳市"), ("全职", "实习"),
                     ("立即投递", "已停止招聘"), ("校园招聘", "社会招聘"), ("硕士", "本科"),
                     ("2027年8月", "2028年8月"), ("人机协作", "广告营销")):
        with pytest.raises(Rejected):
            assess(parse_beike(BEIKE, page.replace(old, new), enabled=True), now=WHEN)
    with pytest.raises(Rejected):
        assess(entry, now=WHEN.replace(year=2027, month=9))


def test_ztc_requires_exact_form_both_first_preferences_and_deadline():
    from bs4 import BeautifulSoup
    from pipeline.campus import ZTC, ZTC_FORM
    from pipeline.careers import parse_ztc
    detail = f"""<title>AI产品经理</title>
    CAMPUS RECRUITMENT · 2027 届 · 研发 AI产品经理 岗位类别 研发 工作城市 成都、上海
    招募对象 2027 届应届毕业生 国内毕业生 2027/01/01 – 2027/06/30 毕业
    网申截止 2026 年 12 月 31 日 <a href="{ZTC_FORM}">前往网申</a>
    岗位职责 AI产品与原型设计 任职资格 <ul><li>本科及以上，接受中短期出差</li></ul> 返回岗位列表"""
    form = """中兴新云2027届校园招聘网申 第一意向岗位 AI产品经理 第二意向岗位 AI产品经理
        第一意向工作地点 成都 第二意向工作地点 成都 提交"""

    def parse(html=detail, application=form):
        return parse_ztc(BeautifulSoup(html, "html.parser"), BeautifulSoup(application, "html.parser"))

    post = parse()
    item = assess(post, now=WHEN.replace(day=31))
    assert item.url == ZTC and item.public()["manualForm"] == ZTC_FORM
    assert "接受中短期出差" in item.conditions
    assert to_job(item)["campus"]["manualForm"] == ZTC_FORM
    with pytest.raises(Rejected):
        assess(post, now=WHEN.replace(year=2027, month=1, day=1))
    with pytest.raises(Rejected):
        parse(html=detail.replace(ZTC_FORM, "https://example.invalid"))
    for text in [form.replace("AI产品经理", "", 1), form.replace("成都", "", 1), form+"问卷已结束"]:
        with pytest.raises(Rejected):
            parse(application=text)
    with pytest.raises(Rejected):
        canonical_url(ZTC_FORM)


def test_team_boilerplate_alone_is_not_agent_work():
    intro = "团队简介：负责内部工具和 Agent 开发。\n"
    with pytest.raises(Rejected):
        assess(replace(P, title="Agent开发工程师", duties=intro+"1、参与基础服务端接口开发。"), now=WHEN)
    one = assess(replace(P, title="Agent开发工程师", duties=intro+"1、开发 Agent 工具调度。"), now=WHEN)
    assert one.role == "Agent 开发"


def test_critical_algorithm_requirements_are_visible_and_priority_is_local():
    source = replace(P, title="算法实习生", campaign="实习 ByteIntern", department="研发 - 算法",
                     duties="1、研究大模型 RAG 和检索算法。",
                     requirements="2027届，熟悉 PyTorch 和 Spark、Hive、Storm、Hadoop 等至少一项分布式系统。")
    vac = assess(source, now=WHEN)
    assert "PyTorch" in vac.skills and "Hive" in vac.conditions[0]
    assert vac.role == "算法" and vac.kind == "实习"
