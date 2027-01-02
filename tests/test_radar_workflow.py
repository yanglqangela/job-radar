"""Exercise the real recommendation path with synthetic jobs and no external I/O."""
import json
from unittest.mock import Mock

import pytest

import daily_jobs as daily
from pipeline import fetch, search
from pipeline.config import RunConfig
from pipeline.digest import job_id, merge_jobs, new_digest
from pipeline.llm import LlmError


def test_partial_search_outage_keeps_other_route(monkeypatch):
    monkeypatch.setattr(search.time, "sleep", lambda _: None)
    result = {"url": "https://jobs.example.org/1"}
    client = Mock()
    client.search.side_effect = [TimeoutError(), TimeoutError(), {"results": [result]}]
    assert search.search_two_route(client, "开发") == [result]
    assert client.search.call_count == 3
    assert "include_domains" in client.search.call_args.kwargs
    client.search.side_effect = TimeoutError()
    with pytest.raises(search.SearchUnavailable):
        search.search_two_route(client, "开发")


def test_fetch_keeps_failed_slot_and_input_order(monkeypatch):
    def fake_fetch(url):
        if url == "second":
            raise fetch.FetchError("timeout")
        return fetch.JdPage(title=url)

    monkeypatch.setattr(fetch, "fetch_jd", fake_fetch)
    results = fetch.fetch_concurrently(["first", "second", "third"], limit=2)
    assert [(url, page.title if page else error) for url, page, error in results] == [
        ("first", "first"), ("second", "timeout"), ("third", "third")
    ]


def test_digest_refresh_preserves_push_state_and_first_seen():
    digest = new_digest("2026-01-01")
    original = {"id": job_id("https://jobs.example.org/1"), "pushed": True,
                "firstSeenAt": "2026-01-01", "summary": "旧"}
    updated = {"id": job_id("https://jobs.example.org/1/?source=x"), "pushed": False,
               "firstSeenAt": "2026-01-03", "summary": "新"}
    assert merge_jobs(digest, [original.copy()]) == 1
    assert merge_jobs(digest, [updated]) == 0
    assert digest["jobs"] == [{**original, "summary": "新"}]


def test_different_failures_have_different_fallbacks(monkeypatch, tmp_path):
    profile = {"search": {"queries": [{"keywords": "开发"}]},
               "matchProfile": {"skills": ["Python", "Java"]}}
    jobs = [{"url": f"https://jobs.example.org/{i}", "title": "开发"} for i in range(5)]
    page = fetch.JdPage(title="开发", text="招聘 Python 开发工程师，负责数据导入与接口开发。" * 3)
    digest = new_digest("2026-01-01")
    model = Mock()
    model.chat_json.side_effect = [
        LlmError(504, "filter"),  # Keep all candidates.
        LlmError(504, "extract"),  # Skip this job.
        {"title": "开发", "skills": ["Python"]}, LlmError(504, "match"),
        LlmError(504, "extract"),  # The two errors need not be consecutive.
    ]
    monkeypatch.setattr(daily, "load_profile", lambda _: (profile, {}))
    monkeypatch.setattr(daily, "load_digest", lambda *_: digest)
    monkeypatch.setattr(daily, "make_client", lambda *_: None)
    monkeypatch.setattr(daily, "search_two_route", lambda *_: jobs)
    monkeypatch.setattr(daily, "LlmClient", lambda *_: model)
    monkeypatch.setattr(daily, "fetch_concurrently", lambda urls, limit: [(u, page, "") for u in urls])
    monkeypatch.setattr(daily, "META_PATH", tmp_path / "meta.json")
    monkeypatch.setattr(daily, "write_encrypted", Mock())
    assert daily.run(RunConfig("", "", "", push=False)) == 0
    assert model.chat_json.call_count == 5
    assert [j["url"] for j in digest["jobs"]] == [jobs[1]["url"]]
    match = digest["jobs"][0]["match"]
    assert (match["source"], match["score"], match["matchedSkills"]) == ("heuristic", 70, ["Python"])
    assert digest["run"]["counts"]["newCandidates"] == 5
    assert sum(entry["r"] == "failed" for entry in digest["seen"].values()) == 4
    meta = json.loads(daily.META_PATH.read_text(encoding="utf-8"))
    assert meta["status"] == "degraded"
    assert set(meta["degradedReasons"]) == {"heuristic_match", "llm_unavailable"}
