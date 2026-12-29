import type { PortfolioData, PortfolioProject } from "../types.portfolio";

export const directions = { product: "AI 产品经理", engineering: "后端与 Agent 开发" } as const;
export type Direction = keyof typeof directions;

export function selectedDirection(params: URLSearchParams): Direction {
  return params.get("focus") === "tech" ? "engineering" : "product";
}

export function resumePath(direction: Direction) {
  return direction === "engineering" ? "/resume?focus=tech" : "/resume";
}

export function linkForDirection(path: string, direction: Direction) {
  return direction === "engineering" ? path + (path.includes("?") ? "&" : "?") + "focus=tech" : path;
}

export function casePoints(project: PortfolioProject, direction: Direction) {
  const complete = (items: PortfolioProject["strengths"]) =>
    (items || []).filter(item => item.title.trim() && item.detail.trim()).slice(0, 2);
  const preferred = complete(direction === "engineering" ? project.technicalStrengths : project.strengths);
  if (preferred.length) return preferred;
  return complete(direction === "engineering" ? project.strengths : project.technicalStrengths);
}

export function resumeSelection(data: PortfolioData, direction: Direction) {
  const slugs = data.hero.resumeProjects?.[direction] ?? data.hero.featured?.map(item => item.slug) ?? [];
  return [...new Set(slugs)].flatMap(slug => {
    const project = data.projects.find(item => item.slug === slug);
    return project ? [project] : [];
  }).slice(0, 3);
}

export function resumeModel(data: PortfolioData, direction: Direction) {
  const { identity, timeline, hero, contact } = data;
  const degree = hero.paragraphs.find(line => /在读|届/.test(line) && line.length < 45);
  const work = timeline.items.filter(item => item.kind === "work").map(item => {
    const { technicalBullets, ...entry } = item;
    return direction === "engineering" && technicalBullets?.length ? { ...entry, bullets: technicalBullets } : entry;
  });
  const education = timeline.items.filter(item => item.kind === "education");
  const github = contact.links.find(link => /^https:\/\/github\.com\//i.test(link.url))?.url;
  const certificates = timeline.compactItems.filter(item => item.kind === "certificate" &&
    !education.some(entry => entry.bullets.some(line => line.replace("大学英语六级", "CET-6").includes(item.title))));
  const projects = resumeSelection(data, direction).map(project => {
    const points = casePoints(project, direction);
    return {
      slug: project.slug, name: project.name, pitch: project.pitch, points,
      fallback: points.length ? "" : project.outcome || project.highlights[0],
      stack: project.stack.slice(0, 4),
    };
  });
  return {
    direction, headline: directions[direction], name: identity.name, nameEn: identity.nameEn, location: identity.location,
    email: contact.email, github, degree, work, education, certificates, projects, skills: hero.resumeSkills?.[direction],
  };
}

export type ResumeModel = ReturnType<typeof resumeModel>;
