import { useState } from "react";
import type { Job } from "../types";
import type { Marks } from "../lib/storage";
import { clsx, copyText, safeHost } from "../lib/util";
import { applicationForm, applicationPrompt, cohortLink, officialJob, safeJobLink } from "../lib/campus";
import { ScoreBadge } from "./ScoreBadge";
import { SourceChips } from "./SourceChips";

export function JobCard({
  job,
  active,
  marks,
  onFavorite,
  onApplied,
  onToast,
}: {
  job: Job;
  active: boolean;
  marks: Marks;
  onFavorite: (job: Job) => void;
  onApplied: (job: Job) => void;
  onToast: (message: string, tone?: "info" | "success" | "error") => void;
}) {
  const [open, setOpen] = useState(false);
  const favorite = marks.favorites.includes(job.id);
  const applied = Boolean(marks.applied[job.id]);
  const match = job.match;
  const host = safeHost(job.url);
  const campus = officialJob(job) ? job.campus : undefined;
  const href = safeJobLink(job.url);
  const allow = active && !!campus && !applied;
  const form = allow ? applicationForm(job) : "";
  const checked = campus && new Date(campus.checkedAt);
  async function copyApplication() {
    const prompt = applicationPrompt(job);
    if (!allow || !prompt) return onToast("请重新核验岗位后再操作", "error");
    try {
      await copyText(prompt);
      onToast("已复制。粘贴到 Codex 后，在本机核对并确认投递。", "success");
    } catch { onToast("未能复制投递指令", "error"); }
  }

  return (
    <article className={clsx("card radar-job p-4 transition", applied && "opacity-75")} data-illuminate>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">{job.company || "未知公司"}</span>
            {campus && <span>· {campus.manualForm ? "校招网申" : cohortLink(job) ? "重庆分公司" : campus.code}</span>}
            {host && <span className="hidden truncate sm:inline">· {host}</span>}
          </div>
          <h3 className="mt-1 text-[15px] font-semibold leading-snug">{job.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            {campus && <span>{campus.kind}</span>}
            {job.location && <span>{job.location}</span>}
            {job.salary && <span>{job.salary}</span>}
            {job.category && <span className="chip bg-slate-100 dark:bg-slate-800">{job.category}</span>}
          </div>
        </div>
        {campus ? <span className="campus-check" data-recent={active}>{active ? "官网已核对" : "历史记录"}</span>
          : <ScoreBadge score={match?.score ?? 0} />}
      </div>

      {campus && <div className="campus-evidence">
        <p>{campus.eligibility}{campus.conditions.length ? " · " + campus.conditions.join("，") : ""}
          {cohortLink(job) && <a className="ml-2 underline" href={cohortLink(job)} target="_blank" rel="noreferrer">核对校招简章</a>}
        </p>
        {campus.case && <h4>可讲的项目　{campus.case}</h4>}
      </div>}
      {match?.summary && (
        <p className={clsx("mt-2.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300", !open && !campus && "line-clamp-2")}>
          {match.summary}
        </p>
      )}

      <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
        <span>{campus && checked ? "核验时间 " + checked.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
          : match?.source === "llm" ? "AI 匹配" : "技能匹配"}</span>
        {favorite && <span className="text-rose-500">已收藏</span>}
        {applied && <span className="text-brand-500">已投递</span>}
      </div>

      <div className="mt-2.5">
        {campus ? job.skills.length > 0 && <p className="campus-terms">岗位提及　{job.skills.join(" · ")}</p>
          : <SourceChips matched={match?.matchedSkills} missing={match?.missingSkills} />}
      </div>

      {open && (
        <div className="mt-3 space-y-3 border-t pt-3 text-[13px] leading-relaxed">
          {campus && <p>官网列出的地点　{campus.allLocations}</p>}
          {job.summary && <p className="text-slate-600 dark:text-slate-300">{job.summary}</p>}
          <Section title="职责" items={job.responsibilities} />
          <Section title="要求" items={job.requirements} />
          <Section title="优势" items={match?.advantages} />
          <Section title="差距" items={match?.gaps} />
          <Section title="建议" items={match?.suggestions} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {href && <a className={clsx(allow ? "btn-primary" : "btn-ghost", "!px-3 !py-1.5 text-xs")}
          href={href} target="_blank" rel="noreferrer">{active ? "查看官网" : "查看原文"}</a>}
        {form && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={form} target="_blank" rel="noreferrer">本人填写网申</a>}
        {allow && applicationPrompt(job) && <button type="button" className="btn-ghost !px-3 !py-1.5 text-xs" onClick={copyApplication}>复制投递指令</button>}
        <button className="btn-ghost !px-3 !py-1.5 text-xs" aria-pressed={favorite} onClick={() => onFavorite(job)}>
          {favorite ? "取消收藏" : "收藏"}
        </button>
        <button
          className={clsx("btn-ghost !px-3 !py-1.5 text-xs", applied && "!border-brand-300 !text-brand-600")}
          aria-pressed={applied} onClick={() => onApplied(job)}
        >
          {applied ? "取消已投" : "标记已投"}
        </button>
        <button
          className="btn-ghost !px-3 !py-1.5 text-xs"
          disabled={!href}
          onClick={() =>
            copyText(href)
              .then(() => onToast("链接已复制", "success"))
              .catch(() => onToast("复制失败", "error"))
          }
        >
          复制链接
        </button>
        <button
          className="btn-ghost !px-3 !py-1.5 text-xs"
          aria-expanded={open} onClick={() => setOpen((v) => !v)}
        >
          {open ? "收起" : "详情"}
        </button>
      </div>
    </article>
  );
}

function Section({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <div className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</div>
      <ul className="list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
