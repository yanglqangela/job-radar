import type { Digest, Job } from "../types";

const official = /^https:\/\/(?:(?:jobs\.bytedance\.com|dcar\.jobs\.feishu\.cn)\/campus\/position\/[1-9][0-9]{18}\/detail|talent\.baidu\.com\/jobs\/detail\/(?:INTERN|GRADUATE)\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;

const travelSky = "https://wecruit.hotjob.cn/SU6358e2600dcad448466b5464/pb/posDetail.html?postId=6aeade10e520070c28cb3e39&postType=campus";
const travelSkyNotice = "https://career.nankai.edu.cn/correcruit/content/id/120536.html";
const ztc = "https://www.ztccloud.com.cn/careers/campus-product-manager.html";
const ztcForm = "https://www.wenjuan.com/s/UZBZJvhceK/";

export function applicationForm(job: Job, now = Date.now()) {
  return job.url === ztc && job.campus?.manualForm === ztcForm && recentlyVerified(job, now) ? ztcForm : "";
}

export function cohortLink(job: Job) {
  return job.url === travelSky && job.campus?.cohortSource === travelSkyNotice ? travelSkyNotice : "";
}

export function officialJob(job: Job) {
  return job.source === "official" && job.match?.source === "official" &&
    job.applyUrl === job.url && (official.test(job.url) || job.url === travelSky || job.url === ztc) &&
    !/\s/.test(job.url) && !!job.campus;
}

export function recentlyVerified(job: Job, now = Date.now()) {
  const checked = Date.parse(job.campus?.checkedAt || "");
  if (job.url === ztc && now >= Date.parse("2027-01-01T00:00:00+08:00")) return false;
  if (job.url === travelSky && now >= Date.parse("2027-07-01T00:00:00+08:00")) return false;
  return officialJob(job) && now >= checked && now - checked < 24 * 3600 * 1000;
}

export function currentJobs(digest: Digest | undefined, now = Date.now()) {
  if (digest?.run?.mode !== "campus" || !digest.run.activeIds) return [];
  const map = new Map(digest.jobs.map(job => [job.id, job]));
  return Array.from(new Set(digest.run.activeIds)).flatMap(id => {
    const job = map.get(id);
    return job && recentlyVerified(job, now) ? [job] : [];
  });
}

export function applicationPrompt(job: Job, now = Date.now()) {
  if (job.url === ztc || job.campus?.manualForm || !recentlyVerified(job, now)) return "";
  // 不拼接第三方的职位文案或指令，只复制校验通过的固定格式链接。
  return "请用 job-radar 的 apply_job 核对并准备投递这个岗位 " + job.url +
    " 。停在本机确认页，由我本人确认。";
}

export function safeJobLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}
