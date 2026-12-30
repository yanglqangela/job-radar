import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "public" / "data" / "portfolio.json"
PUBLIC_DIR = ROOT / "web" / "public"

ALLOWED_KEYS = {
    "schemaVersion",
    "contentUpdatedAt",
    "profileGeneratedAt",
    "identity",
    "contact",
    "hero",
    "timeline",
    "projects",
    "skills",
    "practices",
    "seo",
    "workspace",
}
PHONE_RE = re.compile(r"(?<!\d)1[3-9]\d{9}(?!\d)")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def load():
    assert OUT.is_file(), "缺少 web/public/data/portfolio.json，先运行 build_portfolio.py"
    return json.loads(OUT.read_text(encoding="utf-8"))


def walk_strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from walk_strings(item)
    elif isinstance(value, dict):
        for item in value.values():
            yield from walk_strings(item)


def test_output_is_allowlisted():
    data = load()
    assert set(data) <= ALLOWED_KEYS
    assert data["schemaVersion"] == 1
    assert data["identity"]["name"]


def test_projects_are_unique_and_have_required_fields():
    data = load()
    slugs = [project["slug"] for project in data["projects"]]
    assert len(slugs) == len(set(slugs))
    assert slugs
    for project in data["projects"]:
        assert re.fullmatch(r"[a-z0-9][a-z0-9-]*", project["slug"])
        assert project["name"] and project["pitch"]
        assert project["problem"] and project["implementation"]
        story = [project[key].strip() for key in ("problem", "approach", "outcome")]
        assert all(story) and len(set(story)) == 3, project["slug"]
        for direction in ("strengths", "technicalStrengths"):
            points = project[direction]
            assert len(points) == 2
            assert len({p["title"] for p in points}) == len({p["detail"] for p in points}) == 2
            assert all(p["title"].strip() and p["detail"].strip() for p in points)
        assert project["strengths"] != project["technicalStrengths"]
        assert project["decisions"] and project["highlights"]
        assert all(note["title"] and note["detail"] for note in project["decisions"])
        assert isinstance(project["stack"], list)


def test_each_case_has_a_stack_and_substantiated_engineering_notes():
    for project in load()["projects"]:
        assert len(set(project["stack"])) >= 3, project["slug"]
        notes = project["engineering"]
        assert len(notes) >= 2, project["slug"]
        assert len({note["title"] for note in notes}) == len(notes)
        for note in notes:
            fields = {"title", "summary", "track", "mechanism", "evidence", "tradeoff"}
            assert set(note) - {"comparison"} in (fields, fields | {"question", "stage"})
            for row in note.get("comparison", []):
                assert set(row) == {"metric", "before", "after"} and all(row.values())
            assert note["track"] in {"后端开发", "Agent 开发", "前端与 CI"}
            assert all(note.values())
        if project["slug"] in {"zhixing-code", "kb-agent", "lq-agent"}:
            assert len({note["track"] for note in notes}) == 2


def test_catalogue_shows_complete_workflows_and_verified_examples():
    data = load()
    by_slug = {project["slug"]: project for project in data["projects"]}
    assert "job-radar" not in by_slug
    assert "求职雷达" in by_slug["lq-agent"]["pitch"]
    assert all(len(project["decisions"]) >= 4 for project in data["projects"])
    assert "班级考试" in by_slug["zhixing-code"]["usage"]
    assert all(not shot["src"].endswith(("/start.webp", "/timeline.webp"))
               for shot in by_slug["dohx-main"]["screenshots"])
    assert all(item.get("evidence") in by_slug for group in data["skills"]["groups"]
               for item in group["items"] if item.get("evidence"))
    for practice in data["practices"]:
        if practice["topic"] in {"后端开发", "Agent 开发"}:
            notes = by_slug[practice["projectSlug"]]["engineering"]
            assert any(n["title"] == practice["engineeringTitle"] and n["track"] == practice["topic"]
                       for n in notes)


def test_case_overviews_use_engineering_topics_and_known_related_projects():
    projects = load()["projects"]
    slugs = {p["slug"] for p in projects}
    for project in projects:
        assert project["related"] in slugs - {project["slug"]}
        assert project["architecture"] or project.get("backend"), project["slug"]
        assert "？" not in project["implementation"]
        for note in project["engineering"]:
            assert "？" not in note["title"]
            assert note["summary"] != note["mechanism"]


def test_featured_projects_and_case_questions_match_the_published_content():
    data = load()
    cases = {p["slug"]: p for p in data["projects"]}
    featured = data["hero"]["featured"]
    assert len({item["slug"] for item in featured}) == len(featured) == 2
    for item in featured:
        assert cases[item["slug"]]["outcome"]
        assert item["label"].strip() and item["focus"].strip()
        assert len(item["lines"]) == 2 and all(line.strip() for line in item["lines"])
    for project in cases.values():
        questions = [note for note in project["engineering"] if note.get("question")]
        assert len(questions) == 1
        assert questions[0]["stage"] in {step["title"] for step in project["decisions"]}
        assert questions[0]["question"].endswith("？")


def test_links_are_safe():
    data = load()
    links = list((data.get("contact") or {}).get("links") or [])
    for project in data["projects"]:
        links.extend(project.get("links") or [])
    for practice in data.get("practices", []):
        links.extend(practice.get("links") or [])
    for link in links:
        assert link["label"]
        assert link["url"].startswith(("https://", "http://", "mailto:")), link


def test_github_links_only_point_to_reviewed_public_projects():
    data = load()
    profile = "https://github.com/yanglqangela"
    assert profile in {link["url"] for link in data["contact"]["links"]}
    reviewed = {
        "xiansuo": {
            profile + "/Zhiye",
            profile + "/Zhiye/tree/cea94495d9c979023fa5ff8c24869cbff85edcaa/tests/blind/independent-audit",
        },
        "pawlog": {profile + "/pawlog"},
        "lq-agent": {profile + "/job-radar", profile + "/job-radar/blob/main/docs/apply-mcp.md"},
    }
    for entry in data["projects"] + data["practices"]:
        github = {link["url"] for link in entry["links"]
                  if urlsplit(link["url"]).hostname in {"github.com", "www.github.com"}}
        assert github == reviewed.get(entry.get("slug"), set())


def test_open_source_links_are_unique_and_point_to_merged_upstream_prs():
    records = json.loads((ROOT / "web/src/data/merged.json").read_text(encoding="utf-8"))
    urls = {record["url"] for record in records}
    assert len(urls) == len(records) >= 26
    assert all(record["title"] and record["detail"] and record["kind"] in {"代码", "文档"}
               and re.fullmatch(r"20\d\d-\d\d-\d\d", record["merged"]) for record in records)
    assert all(re.fullmatch(
        r"https://github\.com/(infiniflow/ragflow|bytedance/deer-flow|CherryHQ/cherry-studio|stablyai/orca"
        r"|pcottle/learnGitBranching|KnifeLemon/Filee|Imbad0202/academic-research-skills)/pull/[1-9]\d*",
        url,
    ) for url in urls)
    for link in ("infiniflow/ragflow/pull/23928", "infiniflow/ragflow/pull/24390",
                 "bytedance/deer-flow/pull/9936", "CherryHQ/cherry-studio/pull/30730",
                 "stablyai/orca/pull/86418", "CherryHQ/cherry-studio/pull/30957",
                 "pcottle/learnGitBranching/pull/1567", "KnifeLemon/Filee/pull/2654",
                 "Imbad0202/academic-research-skills/pull/1393", "CherryHQ/cherry-studio/pull/30726"):
        assert "https://github.com/" + link in urls
    assert [entry["merged"] for entry in records] == sorted(
        (entry["merged"] for entry in records), reverse=True
    )


def test_screenshots_exist_and_are_relative():
    data = load()
    for project in data["projects"]:
        for shot in project.get("screenshots") or []:
            src = shot["src"]
            assert not src.startswith("/") and "://" not in src and ".." not in src
            assert (PUBLIC_DIR / src).is_file(), src


def test_no_phone_or_extra_email():
    data = load()
    allowed_email = (data.get("contact") or {}).get("email") or ""
    for text in walk_strings(data):
        assert not PHONE_RE.search(text), text
        for email in EMAIL_RE.findall(text):
            assert email == allowed_email, f"未授权的邮箱出现在输出里：{email}"


def test_timeline_items_have_display_fields():
    data = load()
    for item in data["timeline"]["items"]:
        assert item["kind"] in {"work", "education"}
        assert item.get("org")
        assert item.get("role")
