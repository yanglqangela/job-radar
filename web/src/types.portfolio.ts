/** 公开作品集数据结构（与 scripts/build_portfolio.py 的输出对应） */

export type PortfolioLink = {
  label: string;
  url: string;
};

export type PortfolioMetric = {
  value: string;
  label: string;
};

export type PortfolioDecision = {
  title: string;
  detail: string;
};

export const engineeringTracks = [
  { id: "backend", label: "后端开发" },
  { id: "agent", label: "Agent 开发" },
  { id: "frontend", label: "前端与 CI" },
] as const;

export type ComparisonRow = { metric: string; before: string; after: string };

export type EngineeringNote = {
  track: typeof engineeringTracks[number]["label"];
  question?: string;
  stage?: string;
  summary?: string;
  title: string;
  mechanism: string;
  tradeoff: string;
  evidence: string;
  comparison?: ComparisonRow[];
};

export type PortfolioBackendFeature = {
  title: string;
  detail: string;
};

export type PortfolioScreenshot = {
  src: string;
  alt?: string;
  caption?: string;
};

export type PortfolioProject = {
  slug: string;
  related?: string;
  contribution?: string;
  category?: string;
  architecture?: PortfolioDecision[];
  name: string;
  nameEn?: string;
  year?: string;
  pitch: string;
  strengths?: PortfolioDecision[];
  technicalStrengths?: PortfolioDecision[];
  implementation?: string;
  problem?: string;
  approach?: string;
  outcome?: string;
  usage?: string;
  role?: string;
  decisions: PortfolioDecision[];
  engineering?: EngineeringNote[];
  backend?: PortfolioBackendFeature[];
  stack: string[];
  highlights: string[];
  metrics: PortfolioMetric[];
  links: PortfolioLink[];
  screenshots: PortfolioScreenshot[];
  cover?: string;
};

export type TimelineItem = {
  kind: "work" | "education";
  period?: string;
  org: string;
  role?: string;
  roleEn?: string;
  location?: string;
  bullets: string[];
  technicalBullets?: string[];
  tags?: string[];
};

export type TimelineCompactItem = {
  kind: string;
  title: string;
  meta?: string;
};

export type SkillItem = {
  name: string;
  evidence?: string;
};

export type SkillGroup = {
  name: string;
  nameEn?: string;
  items: SkillItem[];
};

export type PortfolioData = {
  schemaVersion: 1;
  practices?: Array<{
    topic: string;
    title: string;
    engineeringTitle?: string;
    scenario: string;
    steps: string[];
    projectSlug: string;
    links: PortfolioLink[];
  }>;
  contentUpdatedAt?: string;
  profileGeneratedAt?: string;
  identity: {
    name: string;
    nameEn?: string;
    headline?: string;
    headlineEn?: string;
    location?: string;
    availability?: string;
  };
  contact: {
    email?: string;
    links: PortfolioLink[];
  };
  hero: {
    resumeProjects?: { product?: string[]; engineering?: string[] };
    resumeSkills?: { product?: string[]; engineering?: string[] };
    featured?: Array<{ slug: string; label: string; focus: string; lines: string[] }>;
    eyebrow?: string;
    title?: string;
    subtitleEn?: string;
    paragraphs: string[];
    scrollHint?: string;
  };
  timeline: {
    title: string;
    titleEn?: string;
    items: TimelineItem[];
    compactItems: TimelineCompactItem[];
  };
  projects: PortfolioProject[];
  skills: {
    title: string;
    titleEn?: string;
    groups: SkillGroup[];
  };
  seo?: {
    title?: string;
    description?: string;
  };
  workspace?: {
    label?: string;
    hint?: string;
  };
};
