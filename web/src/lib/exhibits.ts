import type { PortfolioProject } from "../types.portfolio";

// A study illustrates only the published cover. Respect custom images supplied in the editor.
const studies = new Map([
  ["lq-agent", ["lq-agent/cover.jpg", "workflow"]],
  ["kb-agent", ["kb-agent/cover.jpg", "index-lens"]],
  ["job-radar", ["job-radar/cover.jpg", "radar"]],
  ["dosh-global", ["dosh-cover.jpg", "ceramics"]],
  ["cpi", ["cpi/cover.jpg", "research"]],
  ["zhixing-code", ["zhixing-code/cover.webp", "learning"]],
  ["dohx-main", ["dohx-main/bathroom.webp", "renovation"]],
  ["crm-hermes-mvp", ["crm-hermes-mvp/twenty-local.webp", "contacts"]],
  ["skillshub", ["skillshub/offerings.webp", "modules"]],
  ["compute-asset-platform", ["compute-asset-platform/dashboard.webp", "servers"]],
]);

export function studyFor(project: PortfolioProject, small = false) {
  const study = studies.get(project.slug);
  if (!study || project.cover !== `assets/projects/${study[0]}`) return;
  return `assets/gallery/${study[1]}${small ? "-sm" : ""}.webp`;
}

export function exhibitTitle({ name, nameEn }: PortfolioProject) {
  const alias = nameEn?.trim();
  const [title, ...description] = name.split(" · ");
  if (description.length) return [title, description.join(" · ")];
  if (!alias || name.startsWith(alias)) return [name];
  return [name.endsWith(" " + alias) ? name.slice(0, -alias.length).trim() : name, alias];
}
