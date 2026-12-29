"""官网校招扫描与加密发布。默认只打印计数，不发消息，也不投递。"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
from dataclasses import asdict
from datetime import datetime, timedelta
from pathlib import Path
import sys

from pipeline.campus import Posting, Rejected, assess, now_cst, shortlist, to_job
from pipeline.careers import Scan, collect
from pipeline.digest import merge_jobs, prune_digest


def stage(scan: Scan) -> dict:
    return {
        "preparedAt": now_cst().isoformat(),
        "pages": scan.pages,
        "candidates": scan.candidates,
        "fetched": scan.fetched,
        "unavailable": sum(scan.problems.values()),
        "entries": [{"checkedAt": item.checked, "source": asdict(item.source)} for item in scan.accepted],
    }


def build_digest(data: dict, digest: dict, search: dict, now: datetime) -> tuple[dict, dict]:
    def checked(value):
        time = datetime.fromisoformat(value)
        if time.tzinfo is None or not timedelta(0) <= now - time <= timedelta(minutes=30):
            raise Rejected("官网核验已超过 30 分钟，请重新扫描")
        return time

    checked(data["preparedAt"])
    if not data["pages"] and not data["fetched"]:
        raise Rejected("所有来源均不可访问，保留上一次数据")
    excluded = set(search.get("excludeCompanies") or [])
    entries = []
    for row in data["entries"]:
        stamp = checked(row["checkedAt"])
        post = Posting(**row["source"])
        # 跨过零点时按发布时的日期重新检查截止日。
        item = assess(post, now=now)
        if any(name and name in item.company for name in excluded):
            continue
        job = assess(post, now=stamp)
        entries.append(job)
    jobs = [to_job(item) for item in shortlist(entries, 8)]
    run_date = now.date().isoformat()
    for job in jobs:
        job["date"] = run_date
    added = merge_jobs(digest, jobs)
    prune_digest(digest, now.date(), 30)
    degraded = []
    if data["unavailable"]:
        degraded.append("部分招聘页暂不可用")
    if not data["fetched"] and data["candidates"]:
        degraded.append("未能完成岗位详情核验")
    digest["generatedAt"] = now.isoformat()
    digest["runDate"] = run_date
    digest["run"] = {
        "status": "degraded" if degraded else "ok",
        "mode": "campus",
        "activeIds": [j["id"] for j in jobs],
        "counts": {"searched": data["candidates"], "newCandidates": added,
                   "fetched": data["fetched"], "matched": len(jobs), "pushed": 0},
        "degradedReasons": degraded,
    }
    meta = {
        "schemaVersion": 1, "lastRunAt": now.isoformat(), "runDate": run_date,
        "status": digest["run"]["status"], "newJobs": added, "totalJobs": len(digest["jobs"]),
        "degradedReasons": degraded,
    }
    return digest, meta


def publish(data: dict, password: str) -> None:
    # 发布进程不用浏览器。凭据仅用于现有工作台的本地读写。
    if not password:
        raise Rejected("发布缺少 SITE_PASSWORD")
    import daily_jobs as original
    from crypto import write_encrypted

    now = now_cst()
    profile, kdf = original.load_profile(password)
    previous = original.load_digest(password, now.date().isoformat())
    digest, meta = build_digest(data, previous, profile.get("search") or {}, now)
    write_encrypted(original.DIGEST_PATH, digest, password, kdf=kdf)
    tmp = original.META_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, original.META_PATH)
    print("工作台已更新，本轮核验通过", len(digest["run"]["activeIds"]), "条。")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--preview", action="store_true", help="在本机查看选中的公开岗位")
    group.add_argument("--stage", type=Path, help="将官网信息暂存到指定的临时文件")
    group.add_argument("--publish", type=Path, help="只读取刚刚暂存的岗位，写入加密工作台")
    args = parser.parse_args()
    try:
        if args.publish:
            publish(json.loads(args.publish.read_text(encoding="utf-8")), os.environ.get("SITE_PASSWORD", ""))
            return 0
        if args.stage and args.stage.resolve().is_relative_to(Path(__file__).resolve().parents[1]):
            raise Rejected("扫描中间文件不能放进仓库")
        scan = asyncio.run(collect())
        if not scan.pages and not scan.fetched:
            raise Rejected("来源均不可用，未更新工作台")
        if args.preview:
            print(json.dumps([v.public() for v in scan.select()], indent=2, ensure_ascii=False))
        else:
            print(f"列表 {scan.pages}，详情 {scan.fetched}，符合条件 {len(scan.accepted)}，读取失败 {sum(scan.problems.values())}。")
        if args.stage:
            with args.stage.open("x", encoding="utf-8") as f:
                json.dump(stage(scan), f, ensure_ascii=False)
        return 0
    except Rejected as exc:
        print(str(exc), file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"岗位流程未完成（{type(exc).__name__}），未发送任何消息。", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
