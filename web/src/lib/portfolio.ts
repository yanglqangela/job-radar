/** 公开作品集数据加载；与加密的 meta/profile/digest 无关 */

import type { PortfolioData, PortfolioProject } from "../types.portfolio";

const BASE = import.meta.env.BASE_URL;
const DRAFT_KEY = "job-radar-portfolio-draft";

export type PortfolioDraft = {
  identity?: Partial<PortfolioData["identity"]>;
  hero?: Partial<PortfolioData["hero"]>;
  workspace?: Partial<NonNullable<PortfolioData["workspace"]>>;
  projects?: PortfolioProject[];
  projectBaseSlugs?: string[];
  editedEngineering?: string[];
};

export function loadPortfolioDraft(): PortfolioDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as PortfolioDraft) : null;
  } catch {
    return null;
  }
}

export function savePortfolioDraft(draft: PortfolioDraft): void {
  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function applyDraft(data: PortfolioData, draft: PortfolioDraft | null): PortfolioData {
  if (!draft) return data;
  const draftProjects = Array.isArray(draft.projects) ? draft.projects : undefined;
  // Drafts created before the catalogue expanded could only remove these five published projects.
  const known = new Set(Array.isArray(draft.projectBaseSlugs)
    ? draft.projectBaseSlugs : ["lq-agent", "kb-agent", "job-radar", "dosh-global", "cpi"]);
  const published = new Map(data.projects.map((project) => [project.slug, project]));
  const edited = draftProjects?.filter(project => project.slug !== "job-radar" || published.has("job-radar")).map((project) => {
    known.add(project.slug);
    const base = published.get(project.slug);
    const outdated = project.slug === "dohx-main" && project.screenshots?.some(shot =>
      /^assets\/projects\/dohx-main\/(start|timeline)\.webp$/.test(shot.src));
    const screenshots = outdated || (!draft.projectBaseSlugs && project.slug === "cpi" && !project.screenshots?.length)
      ? base?.screenshots : project.screenshots;
    // Keep published notes for older drafts and projects whose notes were never edited.
    const engineering = !base || draft.editedEngineering?.includes(project.slug)
      ? project.engineering : base.engineering;
    // Links always come from public data. Old drafts may still contain private repository URLs.
    return { ...base, ...project, engineering, links: base?.links ?? [], screenshots: screenshots ?? [] };
  });
  return {
    ...data,
    identity: { ...data.identity, ...(draft.identity || {}) },
    hero: { ...data.hero, ...(draft.hero || {}) },
    workspace: { ...data.workspace, ...(draft.workspace || {}) },
    projects: edited ? [...edited, ...data.projects.filter((project) => !known.has(project.slug))] : data.projects,
  };
}

export async function loadPortfolio(withDraft = true): Promise<PortfolioData | null> {
  try {
    const res = await fetch(`${BASE}data/portfolio.json?ts=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as PortfolioData;
    if (
      !data ||
      data.schemaVersion !== 1 ||
      !data.identity?.name ||
      !Array.isArray(data.projects) ||
      !data.timeline ||
      !data.skills
    ) {
      return null;
    }
    return withDraft ? applyDraft(data, loadPortfolioDraft()) : data;
  } catch {
    return null;
  }
}

/** 截图和静态资源都走 BASE_URL，兼容 "./" 与 "/<repo>/" 两种部署 base */
export function assetUrl(src: string): string {
  if (/^(?:data:|blob:|https?:\/\/|\/\/)/i.test(src)) return src;
  return `${BASE}${src.replace(/^\/+/, "")}`;
}

// CSS variables resolve relative URLs against the bundled stylesheet under assets/.
export function cssAssetUrl(src: string): string {
  return `url("${new URL(assetUrl(src), document.baseURI).href}")`;
}

export function mailtoHref(email: string): string {
  return `mailto:${email.trim()}`;
}

export function emailHref(email?: string): string | null {
  const value = (email || "").trim();
  return value.includes("@") ? mailtoHref(value) : null;
}
