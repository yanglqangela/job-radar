// Public, standalone project skills in the author's profile repository.
// The site links to the source. It never downloads or executes a project script.
export const skillDirectory = "https://github.com/yanglqangela/yanglqangela/tree/main/skills";

export const projectSkills = [
  {
    id: "ui-acceptance-report",
    model: "camera",
    tab: "界面验收",
    title: "界面验收报告",
    description: "同事拿到一张截图，怎么找到我点过的按钮？我让 Agent 保留完整页面，逐步标出点击位置和结果，整理成一份离线 HTML 报告。",
    action: "翻看验收示例",
  },
  {
    id: "collaborative-development",
    model: "branch",
    tab: "协同开发",
    title: "协同开发",
    description: "从开分支到交付，我把团队规范拆到每一步。接手的人能看到改动基于哪个版本、哪些检查已经做过、哪些还在等 CI。",
    action: "查看交接示例",
  },
  {
    id: "gitlab-mr-auto-merge",
    model: "switch",
    tab: "合并检查",
    title: "GitLab MR 与自动合并",
    description: "评审后又推了一次代码，之前的检查还算数吗？我让 Agent 对照最新提交，重新核对评审、流水线和授权，再决定能否开启自动合并。",
    action: "试试合并判断",
  },
] as const;

export type ProjectSkill = (typeof projectSkills)[number];

export function skillSource(skill: ProjectSkill) {
  return `https://github.com/yanglqangela/yanglqangela/blob/main/skills/${skill.id}/SKILL.md`;
}
