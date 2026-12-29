import records from "../data/merged.json";

const names: Record<string, string> = {
  "infiniflow/ragflow": "RAGFlow",
  "bytedance/deer-flow": "DeerFlow",
  "CherryHQ/cherry-studio": "Cherry Studio",
  "stablyai/orca": "Orca",
};

export const contributions = records.map(item => {
  const [owner, repo, , number] = new URL(item.url).pathname.slice(1).split("/");
  const project = names[owner + "/" + repo] || repo;
  return { ...item, project, number };
});

export const contributedProjects = Object.values(names);

export function selectedPRs(...identifiers: string[]) {
  return identifiers.flatMap(id => {
    const record = contributions.find(pr => pr.url.endsWith("/" + id));
    return record ? [record] : [];
  });
}
