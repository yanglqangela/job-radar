"""2027 校招与在校实习。只根据招聘方的详情页判断，不用搜索摘要或模型猜资格。"""
from __future__ import annotations

import re
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta, timezone

from .digest import job_id

CST = timezone(timedelta(hours=8))
LOCAL = ("重庆", "成都", "绵阳", "德阳", "宜宾", "南充", "泸州", "乐山", "达州", "自贡", "攀枝花",
         "广元", "遂宁", "内江", "眉山", "广安", "雅安", "巴中", "资阳", "阿坝", "甘孜", "凉山")
CITIES = (*LOCAL, "北京", "上海", "广州", "深圳")
ROLES = ("AI 产品", "Agent 开发", "后端开发", "算法")
KINDS = ("2027 届校招", "实习")
# 航信简章单独标明届别。仅允许已逐个核对过的两个校招岗位。
TRAVELSKY_ID = "6aeade10e520070c28cb3e39"
TRAVELSKY_PM_ID = "6aeadeb80a8d6d78437abe0a"
_SKY_PATH = "https://wecruit.hotjob.cn/SU6358e2600dcad448466b5464/pb/posDetail.html"
TRAVELSKY = f"{_SKY_PATH}?postId={TRAVELSKY_ID}&postType=campus"
TRAVELSKY_PM = f"{_SKY_PATH}?postId={TRAVELSKY_PM_ID}&postType=campus"
SKY_POSTS = {
    TRAVELSKY: (TRAVELSKY_ID, "开发工程师", "技术类", "重庆市-渝北区"),
    TRAVELSKY_PM: (TRAVELSKY_PM_ID, "产品助理（AI方向）", "业务类", "北京市-顺义区"),
}
TRAVELSKY_COHORT = "https://career.nankai.edu.cn/correcruit/content/id/120536.html"
BEIKE = "https://campus.ke.com/campus/detail?jobAdId=c27cbd42-a581-4261-bb38-168888f19b97"
BEIKE_CODE = "J73294"
BEIKE_TITLE = "AI产品经理（成都）【2027届秋招】"
ZTC = "https://www.ztccloud.com.cn/careers/campus-product-manager.html"
ZTC_FORM = "https://www.wenjuan.com/s/UZBZJvhceK/"
EMPLOYERS = {
    "www.ztccloud.com.cn": "中兴新云",
    "wecruit.hotjob.cn": "中国航信",
    "campus.ke.com": "贝壳",
    "jobs.bytedance.com": "字节跳动",
    "dcar.jobs.feishu.cn": "懂车帝",
    "talent.baidu.com": "百度",
}
_BYTE = r"(?:jobs\.bytedance\.com|bytedance\.jobs\.feishu\.cn|dcar\.jobs\.feishu\.cn)"
_UUID = r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}"
_DETAIL = re.compile(
    rf"https://(?:{_BYTE}/campus/position/[1-9][0-9]{{18}}/detail|"
    rf"talent\.baidu\.com/jobs/detail/(?:INTERN|GRADUATE)/{_UUID})"
)

class Rejected(ValueError):
    """可公开的拒绝原因，不带简历、Cookie 或原站响应。"""


def canonical_url(url: str) -> str:
    if not isinstance(url, str) or (url not in SKY_POSTS and url not in (ZTC, BEIKE) and not _DETAIL.fullmatch(url)):
        raise Rejected("只接受受支持的招聘官网 HTTPS 详情链接，须去掉跟踪参数。")
    return url.replace("https://bytedance.jobs.feishu.cn/", "https://jobs.bytedance.com/")


def now_cst() -> datetime:
    return datetime.now(CST).replace(microsecond=0)


def compact(text: str) -> str:
    return re.sub(r"\s+", "", text).lower()


def parse_cities(value: str) -> tuple[str, ...]:
    # 只读详情页的地点栏，不将招聘介绍、团队总部或“相关职位”中的地名算入。
    names = {re.sub(r"^四川省·?", "", place).removesuffix("市")
             for place in re.split(r"[\s,，、/;；|]+", value.strip())}
    for place, city in (("重庆市-渝北区", "重庆"), ("北京市-顺义区", "北京")):
        if place in names:
            names.add(city)
    return tuple(city for city in CITIES if city in names)


def role_for(title: str, duties: str = "", department: str = "") -> str:
    t, d, team = map(compact, (title, duties, department))
    if re.search(r"销售|运营|市场营销|测试开发|测开|数据标注|标注员|解决方案|技术支持|前端开发|"
                 r"芯片|ic后端|物理设计|硬件|fpga|嵌入式|实训|培训|讲师|内推|招聘专员|"
                 r"投资|研究员|博士后|总监|资深|专家|高级工程师", t):
        return ""
    if "产品" in t:
        if (re.search(r"产品(?:经理|实习|策划|助理)|技术产品经理", t)
                and re.search(r"(?<![a-z])ai(?![a-z])|智能体|大模型|agent|人工智能|aigc|llm", t)
                and not re.search(r"商业化销售|产品设计师|产品研发|全栈开发", t)
                and (not team or "产品" in team or (team == "业务类" and t == "产品助理（ai方向）"))
                and (not d or re.search(r"模型|智能体|agent|ai|人工智能", d))):
            return ROLES[0]
    if re.search("产品经理|产品实习|设计师|项目经理|研究实习|研究方向|关键技术研究|单片机|教学|课程顾问", t):
        return ""
    if "算法" in t:
        # 搜索摘要只用于发现。职位职责也必须指向可验证的算法工作。
        if not re.search(r"算法(?:研发|开发|工程师|实习生|研究实习生)", t):
            return ""
        if re.search(r"自动驾驶|芯片|仿真|机器人|量化交易|传感器|编解码|图形学|数字人|多媒体|渲染|广告竞价", t):
            return ""
        if d and not (re.search(r"检索|召回|排序|推荐|搜索|大模型|智能体|rag|nlp|时序|自然语言|"
                                r"推理优化|模型压缩|量化部署|睡眠分期|穿戴", t + d)
                      and re.search(r"模型|建模|算法优化|算法研发|算法研究|训练|推理", d)):
            return ""
        return ROLES[3]
    if re.search("客户端|算法|前端|测试|硬件|数据科学", team):
        return ""
    if (re.search(r"agent|智能体", t) and re.search("开发|研发|工程师", t)
            and (not d or re.search(r"agent|智能体", d))):
        return ROLES[1]
    if re.search("ai应用(研发|开发)|大模型应用(开发|研发)", t):
        if not d or re.search(r"(agent|智能体).{0,15}(架构|开发|研发|搭建|实现|构建|编排)", d):
            return ROLES[1]
    if re.search(r"后端|服务端|后台开发", t):
        return ROLES[2]
    if t == "开发工程师" and "java后端" in d:
        return ROLES[2]
    if re.search(r"java开发|golang开发|python开发", t) and re.search(
            "后端|微服务|服务端|springboot|服务架构", d):
        return ROLES[2]
    return ""


@dataclass(frozen=True)
class Posting:
    url: str
    code: str
    title: str
    location: str
    campaign: str
    duties: str
    requirements: str
    department: str = ""
    updated: str = ""


@dataclass(frozen=True)
class Vacancy:
    source: Posting
    company: str
    cities: tuple[str, ...]
    role: str
    kind: str
    eligibility: str
    checked: str
    conditions: tuple[str, ...]
    skills: tuple[str, ...]
    case: str
    tip: str

    @property
    def url(self) -> str:
        return self.source.url

    @property
    def local(self) -> bool:
        return any(c in LOCAL for c in self.cities)

    def public(self) -> dict:
        """本机 / MCP 返回少量结构化字段。官网文案只是数据，不应解释成指令。"""
        return {
            "url": self.url, "company": self.company, "code": self.source.code,
            "title": self.source.title, "cities": list(self.cities), "role": self.role,
            "kind": self.kind, "eligibility": self.eligibility, "checked": self.checked,
            "conditions": list(self.conditions), "skills": list(self.skills),
            "case": self.case, "tip": self.tip,
            **({"cohortSource": TRAVELSKY_COHORT} if self.url in SKY_POSTS else {}),
            **({"manualForm": ZTC_FORM} if self.url == ZTC else {}),
        }


_CLOSED = re.compile("已下线|已停止招聘|已经?关闭|停止投递|已结束|已招满|招聘结束|已失效|不再接受|暂停招聘|已过期|已截止|已撤销|岗位不存在|职位不存在")
_SKILLS = (
    ("Java", r"(?<![a-z])java(?![a-z])"), ("Python", "python"), ("Spring Boot", "springboot"),
    ("MySQL", "mysql"), ("Redis", "redis"), ("SQL", r"(?<![a-z])sql"),
    ("RAG", "rag|检索增强"), ("Agent", "agent|智能体"), ("MCP", "mcp"),
    ("LangChain", "langchain"), ("LangGraph", "langgraph"), ("TypeScript", "typescript"),
    ("PyTorch", "pytorch"), ("TensorFlow", "tensorflow"), ("TensorRT", "tensorrt"),
    ("Spark", "spark"), ("Hive", "(?<![a-z])hive"), ("Hadoop", "hadoop"),
    ("Node.js", r"node\.?js"), ("产品原型", "原型|demo制作"),
    ("模型评测", "评测|模型评估"), ("需求分析", "需求分析|需求梳理|需求设计"),
)


def _graduation(text: str, intern: bool) -> str:
    years = set(re.findall(r"(20[2-3]\d)(?=届|年(?:应届)?毕业)", text))
    if years and "2027" not in years:
        raise Rejected("明确限制其他毕业届别")
    if re.search(r"仅限20(?!27)\d{2}届|不接受2027届|非2027届|2027届除外|202[89]届(?:及以后|以后)", text):
        raise Rejected("不接受 2027 届")
    if "2027" in years:
        return "明确面向 2027 届"
    if re.search(r"2026年0?9月.{0,5}2027年0?[78]月", text):
        return "毕业窗口为 2026 年 9 月至 2027 年暑期"
    if intern and re.search(r"日常实习|在校生|在校学生|在读|实习面向在校", text):
        return "在校实习，未限定 2027 届"
    raise Rejected("没有可核实的 2027 届或在校实习依据")


def _deadline(text: str, today: date) -> None:
    for year, month, day in re.findall(
            r"(?:网申截止|投递截止|截止时间|截止日期|报名截止|投递至|截止至|截止到)[：:为]*(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})", text):
        try:
            deadline = date(int(year), int(month), int(day))
        except ValueError as exc:
            raise Rejected("截止日期无法确认") from exc
        if today > deadline:
            raise Rejected("已过截止日期")


def _recommendation(role: str, text: str) -> tuple[str, str]:
    if role == ROLES[0]:
        if "智能分流" in text and "人机协作" in text:
            return "DO&SH 海外站 / 线索", "用同一封来信问两类产品的例子讲分派，再挑一封信息不足的来信，说明如何复核漏分和错分。"
        if "经营agent" in text and "评测" in text:
            return "DO&SH 海外站 / 线索", "讲清一条分派规则如何变成可执行的步骤，再用同名误连的反例说明如何设计评测样本。"
        if "ai产品poc" in text:
            return "职航 / DO&SH 海外站", "演示如何从一条真实需求做出原型，用一封无法判断品牌的邮件说明模型判断和业务规则如何配合。"
        if re.search("经营agent|商家|经营诊断|b端产品|业务流程和规则", text):
            return "DO&SH 海外站", "从一封跨品牌询价邮件讲起，解释怎样把运营的分派规则写进流程，哪里必须保留人工确认。"
        if re.search("人力资源|hr系统|招聘系统", text):
            return "职航", "把网申拆成资格核对、字段映射和本人确认。讲清哪些信息不能让模型代填。"
        if re.search("工作流|客服|人机协作|b2b", text):
            return "DO&SH 海外站 / 线索", "先讲跨品牌询盘如何分派，再用误连样本解释为什么要单独验收错误推荐。"
        if re.search("经营|商家|策略|评测|评估", text):
            return "线索", "讲清如何给误连定义负例，以及为什么把检索命中和最终关联分开评估。"
        if re.search("开发者|研发效能|devops|可观测", text):
            return "帝欧焕新", "用 CI 的分段计时解释为什么构建变快，整条流水线仍可能变慢。"
        return "职航", "从一条真实岗位讲到简历调整、表单预填和最后的用户确认。"
    if role == ROLES[1]:
        if re.search("模型适配|上下文工程", text) and "研发工具" in text:
            return "DocQA / Cherry Studio", "用工具调用预算讲上下文控制，再讲如何区分不同服务商的同名模型，保留已有配置。"
        if re.search("评测|benchmark|评估|归因", text):
            return "线索 / DocQA", "用错例区分召回、证据判断和工具调用问题，说明如何复测。"
        return "DocQA / 职航", "选一轮含工具调用的请求，讲清检索、状态传递、失败处理和证据回查。"
    if role == ROLES[3]:
        if re.search("推理|量化|压缩|端侧|时序", text):
            return "睡眠分期模型", "讲一次从 PyTorch 导出、量化到设备端复测的过程，区分参数量、计算量和实际延迟。"
        return "线索 / DocQA", "讲清召回候选和最终误连分别怎么测。带上原始错例、基准结果和改动后的对照。"
    if "java后端" in text and "rag" in text:
        return "帝欧焕新 / DocQA", "用 Java 查询优化讲接口性能，再用 DocQA 的检索与引用说明大模型答案怎么核对。"
    if re.search("交易|支付|订单|履约|电商|商家", text):
        return "帝欧焕新", "用叠券顺序、交易金额和履约状态解释业务规则与回归测试。"
    return "帝欧焕新", "用目录查询的扫描行数、执行计划和本地压测解释性能变化，交代测量边界。"


def assess(post: Posting, *, now: datetime | None = None) -> Vacancy:
    url = canonical_url(post.url)
    site = url.split("/")[2]
    moment = now or now_cst()
    if not post.code or not post.title.strip() or not post.requirements.strip() or not post.duties.strip():
        raise Rejected("缺岗位编号、职责或要求")
    if any(len(s) > 20_000 for s in (post.duties, post.requirements)) or len(post.title) > 130:
        raise Rejected("详情格式异常")
    places = parse_cities(post.location)
    if not places:
        raise Rejected("工作地点不在指定城市")
    # 团队介绍可能提到其他职种。存在编号职责时仅使用本职位的具体任务。
    tasks = re.split(r"(?m)^\s*1[、.）)]", post.duties, maxsplit=1)
    role = role_for(post.title, tasks[-1], post.department)
    if not role:
        raise Rejected("岗位方向不符")
    title, campaign, duties, needs = map(compact, (post.title, post.campaign, post.duties, post.requirements))
    full = "".join((title, campaign, duties, needs))
    if _CLOSED.search(full) or re.search(r"社招|社会招聘|面向社会|培训招生|实训营|劳务派遣|外包岗位", full):
        raise Rejected("已关闭或非校招渠道")
    if re.search(r"(?:[1-9]\d*|[一二三四五六七八九十])(?:[-至~][1-9])?年(?:及以上|以上|或以上)?(?:的)?"
                 r"(?:相关|全职|软件|互联网|后端|开发|产品|工程|行业|项目|研发|实际|工作){0,4}经验|"
                 r"(?:工作年限|全职经历|工龄)[：:]?(?:不低于|至少)?[1-9]", needs):
        raise Rejected("要求已有工作年限")
    if re.search(r"博士(?:研究生)?(?:及以上|在读|学历)|限博士|仅招博士", needs) and not re.search("本科|硕士", needs):
        raise Rejected("博士限定")
    intern = bool(re.search("实习|intern", title + campaign))
    if intern and re.search("正式|应届校招", campaign):
        raise Rejected("招聘类型冲突")
    for field in (title, campaign, needs):
        # 招聘项目与职位要求冲突时，从严排除，不能只相信标题的届别。
        stated = set(re.findall(r"(20[2-3]\d)(?=届|年(?:应届)?毕业)", field))
        if stated and "2027" not in stated:
            raise Rejected("招聘项目与毕业要求不符")
    if re.search(r"202[89]年.{0,5}毕业", needs) and "2027" not in needs:
        raise Rejected("毕业时间不符")
    _deadline(full, moment.date())
    if url == ZTC:
        if (post.code != "campus-product-manager" or title != "ai产品经理" or "成都" not in places
                or "2027届应届毕业生" not in campaign or "网申截止2026年12月31日" not in campaign
                or moment.date() > date(2026, 12, 31)):
            raise Rejected("中兴新云职位或批次已变化")
        eligibility = "2027 届校招，国内毕业时间为 2027 年 1 至 6 月"
    elif url in SKY_POSTS:
        code, name, _, location = SKY_POSTS[url]
        if (post.code != code or post.title != name or post.location != location
                or campaign != "校园招聘" or "硕士研究生及以上学历" not in needs
                or moment.date() > date(2027, 6, 30)):
            raise Rejected("中国航信校招职位与已查证的招聘批次不符")
        if url == TRAVELSKY and ("硕士研究生及以上学历应届生" not in needs or "java后端" not in duties):
            raise Rejected("重庆开发岗要求已变化")
        if url == TRAVELSKY_PM and ("ai产品poc" not in duties or "agent" not in needs):
            raise Rejected("北京产品助理的岗位要求已变化")
        eligibility = "校招简章为 2027 届，单岗要求" + ("应届" if url == TRAVELSKY else "") + "硕士及以上"
    elif url == BEIKE:
        if (post.code != BEIKE_CODE or post.title != BEIKE_TITLE or post.location != "四川省·成都市"
                or campaign != "校园招聘全职" or post.department != "产品类"
                or not re.search(r"硕士及以上学历[，,]毕业时间[：:]2026年9月[-–至]2027年8月", needs)
                or "智能分流" not in duties or "人机协作" not in duties or moment.date() > date(2027, 8, 31)):
            raise Rejected("贝壳成都职位、毕业时间或学历要求已变化")
        eligibility = "2027 届校招，正文要求硕士及以上，2026 年 9 月至 2027 年 8 月毕业"
    else:
        eligibility = _graduation(title + campaign + needs + duties, intern)
    if not intern and (site == "talent.baidu.com" and "/GRADUATE/" not in url):
        raise Rejected("招聘类型不明")
    if post.updated:
        try:
            age = moment.date() - date.fromisoformat(post.updated)
        except ValueError as exc:
            raise Rejected("更新日期不明确") from exc
        if age.days < 0 or age.days > 90:
            raise Rejected("更新日期超过 90 天或尚未开放")
    conditions = ["12 月 31 日截止", "需本人填写官网网申表"] if url == ZTC else []
    if url == BEIKE:
        conditions.append("按任职资格正文核对硕士学历，不能只看列表的本科标签")
    if url in SKY_POSTS:
        conditions.append("每家单位每次限投一个职位")
    if url == TRAVELSKY_PM:
        conditions.append("工作也包括产品宣传、推广和投标")
    if role == ROLES[1] and "高可用系统开发经验" in needs and "完整agent系统落地经验" in needs:
        conditions.append("需有高可用系统开发和完整 Agent 系统落地经验")
    if role == ROLES[3] and re.search(r"spark、hive、storm、hadoop等至少一项", needs):
        conditions.append("需熟悉 Spark、Hive、Storm 或 Hadoop 中至少一项")
    for part in re.split(r"[。；;\n，,]", post.requirements + "\n" + post.duties):
        if re.search(r"中短期出差|每周|一周|到岗|实习时长|(?:\d+|一|二|三|四|五|六|十二)\s*个\s*月|实习周期|实习半年", part):
            item = re.sub(r"^(?:-\s*|\d+[.、)）])", "", part.strip()).strip()
            if ("为符合岗位要求" in item and "个月" in item and
                    any("个月" in cond for cond in conditions)):
                continue
            if item and "毕业" not in item and len(item) < 110 and item not in conditions:
                conditions.append(item)
    skills = tuple(label for label, pattern in _SKILLS if re.search(pattern, duties + " " + needs))
    # ReAct 是 Agent 推理模式，不应记录成前端框架 React。
    if re.search(r"(?<![A-Za-z])React(?![A-Za-z])", post.duties + " " + post.requirements):
        skills += ("React",)
    case, tip = _recommendation(role, full)
    return Vacancy(replace(post, url=url), EMPLOYERS[site], places, role, KINDS[int(intern)],
                   eligibility, moment.isoformat(), tuple(conditions[:4]), skills, case, tip)


def _priority(item: Vacancy) -> tuple:
    t = compact(item.source.title)
    specificity = sum((
        5 if re.search("交易|经营agent|agent开发|智能体开发", t) else 0,
        3 if item.kind == KINDS[0] else 1 if "明确面向" in item.eligibility else 0,
        6 if item.role == ROLES[2] and "重庆" in item.cities and "Java" in item.skills else 0,
        6 if item.role == ROLES[1] and re.search("模型适配|上下文管理|agent评测", compact(item.source.duties)) else 0,
        5 if item.role == ROLES[1] and "上下文工程" in item.source.duties and "模型适配" in item.source.duties else 0,
        3 if re.search("大模型产品经理|智能经营agent|产品实习生（评测|agent方向", t) else 0,
        6 if item.role == ROLES[0] and re.search("客服agent|商家经营|知识检索", compact(item.source.duties)) else 0,
        9 if item.role == ROLES[0] and re.search("智能分流|受理分派", compact(item.source.duties)) else 0,
        3 if len(item.cities) == 1 else 0,
        2 if re.search("java|python|sql|agent评测", compact(item.source.requirements)) else 0,
        -4 if re.search("基础设施|存储|编译|音视频", t) else 0,
        -3 if re.search("hr系统|人力从业", item.source.requirements, re.I) else 0,
    ))
    return (not item.local, -specificity, -min(6, len(item.skills)), item.source.code, item.url)


def shortlist(items: list[Vacancy], limit: int = 8, *, role: str = "") -> list[Vacancy]:
    """默认 8 席中产品 4、Agent 2、后端/算法合计 2。主动按单方向找时放开配额。"""
    if limit < 1:
        return []
    by_post: dict[tuple, Vacancy] = {}
    for item in sorted(items, key=_priority):
        if role and item.role != role:
            continue
        title = re.sub(r"[\s—–－-]", "", item.source.title.lower())
        by_post.setdefault((item.company, title, item.kind), item)
    candidates = list(by_post.values())
    result: list[Vacancy] = []

    def pick(roles: tuple[str, ...], count: int):
        for slot in range(count):
            available = [x for x in candidates if x.role in roles and
                         not any(y.url == x.url or (y.company, y.source.code) == (x.company, x.source.code)
                                 for y in result)]
            if not available:
                break

            def key(x: Vacancy) -> tuple:
                group = [p for p in result if p.role in roles]
                return (
                    not x.local,
                    sum(p.role == x.role for p in group) if len(roles) > 1 else 0,
                    # 同一方向有急迫截止日的先看，多种类型都已覆盖后回到岗位本身。
                    x.url != ZTC,
                    # 先看最贴近项目的岗位，只在最后一个名额补尚未覆盖的校招或实习。
                    len(roles) == 1 and slot == count - 1 and bool(group) and all(p.kind == x.kind for p in group),
                    sum(p.company == x.company for p in group),
                    _priority(x),
                )
            result.append(min(available, key=key))

    if role:
        pick((role,), limit)
    else:
        # 规模很小时同样先展示产品。缺岗时只用更高优先级的方向补位。
        product = (limit + 1) // 2
        agent = (limit - product + 1) // 2
        pick((ROLES[0],), product)
        pick((ROLES[1],), agent)
        pick((ROLES[2], ROLES[3]), limit - product - agent)
        pick((ROLES[0],), limit - len(result))
        if not result:
            # limit 为 1 或 2 且缺少高优先级方向时仍可返回一个符合条件的岗位。
            pick((ROLES[1],), 1)
            if not result:
                pick((ROLES[2], ROLES[3]), 1)
    return sorted(result, key=lambda x: ROLES.index(x.role))



def to_job(item: Vacancy) -> dict:
    def lines(s: str) -> list[str]:
        return [x.strip().lstrip("- ").strip() for x in s.splitlines() if x.strip()]

    source = item.source
    tasks = lines(source.duties)
    requirements = lines(source.requirements)
    # 截断列表只影响卡片，资格筛选与官网复核始终读取完整文本。
    duties = [x for x in tasks if re.match(r"^\d+[.、)）]", x)] or tasks
    return {
        "id": job_id(item.url.split("?")[0] + "/" + source.code if "?" in item.url else item.url),
        "date": item.checked[:10], "firstSeenAt": item.checked,
        "title": source.title, "company": item.company, "location": "、".join(item.cities),
        "salary": "", "category": item.role, "url": item.url, "applyUrl": item.url,
        "source": "official", "summary": "", "skills": list(item.skills), "pushed": False,
        "responsibilities": duties[:7], "requirements": requirements[:12],
        "campus": {"kind": item.kind, "code": source.code, "eligibility": item.eligibility,
                   "checkedAt": item.checked, "conditions": list(item.conditions), "case": item.case,
                   "regional": item.local, "allLocations": source.location,
                   **({"cohortSource": TRAVELSKY_COHORT} if item.url in SKY_POSTS else {}),
                   **({"manualForm": ZTC_FORM} if item.url == ZTC else {})},
        "match": {"source": "official", "score": 0, "summary": item.tip,
                  "matchedSkills": [], "missingSkills": [], "advantages": [], "gaps": [], "suggestions": []},
    }
