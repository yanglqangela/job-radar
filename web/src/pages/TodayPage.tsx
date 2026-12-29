import { useEffect, useMemo, useState } from "react";
import { JobCard } from "../components/JobCard";
import { useApp } from "../lib/appContext";
import { storage, type Marks } from "../lib/storage";
import { clsx, formatDate, relativeTime } from "../lib/util";
import { currentJobs } from "../lib/campus";
import type { Job } from "../types";

type Filter = "all" | "favorite" | "applied" | "archive";

export function TodayPage() {
  const { session, meta, refresh, toast } = useApp();
  const [marks, setMarks] = useState<Marks>(() => storage.getMarks());
  const [filter, setFilter] = useState<Filter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const [role, setRole] = useState("");
  const [region, setRegion] = useState("");
  const [kind, setKind] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const digest = session?.digest;
  const jobs = useMemo(() => digest?.jobs ?? [], [digest]);
  const fresh = useMemo(() => currentJobs(digest, now), [digest, now]);
  const current = new Set(fresh.map(job => job.id));
  const runDate = digest?.runDate ?? "";
  const picked = fresh.filter(job => !marks.applied[job.id] && !marks.hidden?.includes(job.id));
  const pool = filter === "all" ? picked :
    jobs.filter(job => filter === "favorite" ? marks.favorites.includes(job.id)
      : filter === "applied" ? marks.applied[job.id] : !current.has(job.id));
  const filtered = pool.filter(job =>
    (!role || job.category === role) && (!kind || job.campus?.kind === kind)
    && (!region || (region === "川渝" ? job.campus?.regional : job.campus && !job.campus.regional)));
  if (filter !== "all") filtered.sort((a, b) => b.date.localeCompare(a.date));

  function groupJobs() {
    const map = new Map<string, Job[]>();
    for (const job of filtered) {
      const key = job.date || "未分组";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(job);
    }
    return [...map.entries()];
  }
  const groups = groupJobs();

  function toggleFavorite(job: Job) {
    setMarks((prev) => {
      const has = prev.favorites.includes(job.id);
      const next: Marks = {
        ...prev,
        favorites: has ? prev.favorites.filter((id) => id !== job.id) : [...prev.favorites, job.id],
      };
      storage.saveMarks(next);
      return next;
    });
  }

  function toggleApplied(job: Job) {
    setMarks((prev) => {
      const applied = { ...prev.applied };
      if (applied[job.id]) {
        delete applied[job.id];
      } else {
        applied[job.id] = {
          at: new Date().toISOString(),
          title: job.title,
          company: job.company,
          url: job.applyUrl || job.url,
        };
      }
      const next: Marks = { ...prev, applied };
      storage.saveMarks(next);
      return next;
    });
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refresh();
      setNow(Date.now());
      toast("已同步最新数据", "success");
    } catch (err) {
      toast((err as Error).message || "刷新失败", "error");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="radar-today">
      <div className="radar-heading">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">校招与实习</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {meta?.lastRunAt ? `核验于 ${relativeTime(meta.lastRunAt)}` : "尚未同步"}
            {runDate && ` · ${runDate}`}
          </p>
        </div>
        <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? "同步中…" : "刷新"}
        </button>
      </div>

      <div className="radar-stats">
        <Stat label="本轮待看" value={picked.length} />
        <Stat label="川渝可选" value={picked.filter(job => job.campus?.regional).length} />
        <Stat label="标记已投" value={Object.keys(marks.applied).length} />
      </div>

      {session?.digest.run.status !== "ok" && session?.digest.run.status !== undefined && (
        <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
          上次同步未能核对所有来源。
          {session.digest.run.degradedReasons?.join("、") || "部分数据缺失"}
        </div>
      )}

      <div className="radar-filter" role="group" aria-label="筛选岗位">
        {(
          [
            ["all", "本轮推荐"],
            ["favorite", "收藏"],
            ["applied", "已投"],
            ["archive", "历史"],
          ] as [Filter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={filter === key} onClick={() => { setFilter(key); setKind(""); setRole(""); setRegion(""); }}
            className={clsx(
              "flex-1 rounded-lg py-1.5 font-medium transition",
              filter === key
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                : "text-slate-500 dark:text-slate-400",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="campus-lens">
        <label>地点<select value={region} onChange={e => setRegion(e.target.value)}>
          <option value="">川渝优先</option><option>川渝</option><option>其他一线</option>
        </select></label>
        <label>岗位方向<select value={role} onChange={e => setRole(e.target.value)}>
          <option value="">全部方向</option><option>AI 产品</option><option>Agent 开发</option><option>后端开发</option><option>算法</option>
        </select></label>
        <label>招聘类型<select value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">校招和实习</option><option>2027 届校招</option><option>实习</option>
        </select></label>
      </div>
      <p className="campus-explainer" aria-live="polite">当前 {filtered.length} 条。{filter === "all"
        ? "优先看 AI 产品，其次是 Agent 开发，后端和算法作为补充。官网核验超过 24 小时移入历史。"
        : "历史岗位可能已经下线。收藏和已投标记仅保存在这台设备上。"}</p>
      {groups.length === 0 ? (
        <div className="card radar-empty px-5 py-10 text-center text-sm">
          {jobs.length === 0 ? (
            <>
              <p className="font-medium text-slate-700 dark:text-slate-200">还没有岗位数据</p>
              <p className="mt-1">下次同步后可查看核验通过的职位。</p>
            </>
          ) : (
            <p>{filter === "all" && !fresh.length ? "本轮没有仍在核验有效期内的岗位，可在历史中查看旧记录。" : "没有符合当前筛选的岗位。"}</p>
          )}
        </div>
      ) : (
        groups.map(([date, items]) => (
          <section key={date} className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {formatDate(date)}
              </h2>
              <span className="text-[11px] text-slate-400">{items.length} 条</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
            {items.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                active={current.has(job.id)}
                marks={marks}
                onFavorite={toggleFavorite}
                onApplied={toggleApplied}
                onToast={toast}
              />
            ))}
          </section>
        ))
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card radar-stat" data-illuminate>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  );
}
