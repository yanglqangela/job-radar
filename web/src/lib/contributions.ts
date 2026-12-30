import records from "../data/merged.json";

const names: Record<string, string> = {
  "infiniflow/ragflow": "RAGFlow",
  "bytedance/deer-flow": "DeerFlow",
  "CherryHQ/cherry-studio": "Cherry Studio",
  "stablyai/orca": "Orca",
  "pcottle/learnGitBranching": "Learn Git Branching",
  "KnifeLemon/Filee": "Filee",
  "Imbad0202/academic-research-skills": "Academic Research Skills",
};

export const contributions = records.map(item => {
  const [owner, repo, , number] = new URL(item.url).pathname.slice(1).split("/");
  const project = names[owner + "/" + repo] || repo;
  return { ...item, project, number };
});

const projects = new Set(contributions.map(pr => pr.project));
export const contributedProjects = [...new Set([...Object.values(names), ...projects])].filter(name => projects.has(name));

export function selectedPRs(...identifiers: string[]) {
  return identifiers.flatMap(id => {
    const record = contributions.find(pr => pr.url.endsWith("/" + id));
    return record ? [record] : [];
  });
}
