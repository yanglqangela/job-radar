import type { PortfolioData, TimelineItem } from "../types.portfolio";

export type JourneyStop = {
  key: string;
  label: string;
  title: string;
  description: string;
  organization?: string;
  period?: string;
  location?: string;
  study?: string;
};

// Match the subject rather than the index so new entries can be inserted anywhere.
function studyForStop(item: TimelineItem) {
  if (item.kind === "education") return /硕士|博士|研究生/.test(item.role ?? "") ? "research" : "learning";
  const subject = [item.role, ...(item.bullets ?? []), ...(item.tags ?? [])].join(" ");
  if (/穿戴|睡眠分期/.test(subject)) return "sleep-watch";
  if (/卫浴|陶瓷|双品牌海外站/.test(subject)) return "ceramics";
  return "workflow";
}

function periodStart(period?: string): number {
  const match = period?.match(/(\d{4})(?:[./年-](\d{1,2}))?/);
  return match ? Number(match[1]) * 12 + Number(match[2] || 0) : Number.MAX_SAFE_INTEGER;
}

export function buildJourneyStops(data: PortfolioData): JourneyStop[] {
  const { hero, identity, timeline } = data;
  const stops: JourneyStop[] = [{
    key: "introduction",
    label: "自我介绍",
    title: `你好，我是${identity.name}`,
    description: hero?.paragraphs?.find((paragraph) => paragraph.trim())?.trim()
      || hero?.title || identity.headline || "",
  }];

  const items = (timeline?.items ?? [])
    .filter((item) => item.org?.trim() || item.role?.trim())
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "education" ? -1 : 1;
      return periodStart(a.period) - periodStart(b.period);
    });

  items.forEach((item, index) => {
    const title = item.role?.trim() || item.org.trim();
    const bullets = (item.bullets ?? []).map((text) => text.trim()).filter(Boolean);
    const description = item.kind === "education" && bullets.length > 1
      && bullets[0].length + bullets[1].length <= 66
      ? bullets.slice(0, 2).join(" ")
      : bullets[0] ?? "";
    stops.push({
      key: `${item.kind}-${index}`,
      label: item.kind === "education" ? "教育经历" : "工作经历",
      title,
      organization: item.org?.trim() !== title ? item.org?.trim() : undefined,
      period: item.period?.trim(),
      location: item.location?.trim(),
      study: studyForStop(item),
      description,
    });
  });
  return stops;
}
