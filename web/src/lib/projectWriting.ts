import type { EngineeringNote, PortfolioDecision, PortfolioProject } from "../types.portfolio";

export const PITCH_LIMIT = 52;

export function newProject(): PortfolioProject {
  return {
    slug: `new-project-${Date.now().toString(36)}`, year: String(new Date().getFullYear()),
    name: "", pitch: "", decisions: [], stack: [], highlights: [], metrics: [], links: [],
    engineering: [], screenshots: [],
  };
}

/** Only punctuation is supplied here. The author provides every claim. */
export function composePitch(who: string, task: string, outcome: string) {
  const parts = [who, task, outcome].map(value => value.trim()
    .replace(/\s+/g, " ").replace(/[，。！？；、,.!?;\s]+$/u, ""));
  if (!parts.every(Boolean)) return "";
  const space = /[a-z\d]$/i.test(parts[0]) && /^[a-z\d]/i.test(parts[1]) ? " " : "";
  return parts[0] + space + parts[1] + "，" + parts[2] + "。";
}

export function newNote(): EngineeringNote {
  return { track: "后端开发", title: "", summary: "", mechanism: "", tradeoff: "", evidence: "" };
}

export function chooseQuestion(notes: EngineeringNote[], index: number) {
  const previous = notes.find(note => note.question !== undefined);
  return notes.map((note, i) => {
    const { question, stage, ...rest } = note;
    return i === index
      ? { ...rest, question: previous?.question ?? "", stage: previous?.stage ?? "" }
      : rest;
  });
}

/** Keep the cross-link when an author edits a workflow step in place. */
export function updateSteps(project: PortfolioProject, decisions: PortfolioDecision[]) {
  const engineering = project.engineering?.map(note => {
    if (!note.stage) return note;
    const index = project.decisions.findIndex(item => item.title === note.stage);
    if (index < 0) return note;
    const renamed = decisions.length === project.decisions.length;
    const stage = renamed ? decisions[index].title : decisions.find(item => item.title === note.stage)?.title;
    return { ...note, stage: stage || "" };
  });
  return { decisions, engineering };
}

const trimList = (values: string[]) => values.map(v => v.trim()).filter(Boolean);
const cleanSteps = (items: PortfolioDecision[]) => items
  .map(({ title, detail }) => ({ title: title.trim(), detail: detail.trim() }))
  .filter(item => item.title || item.detail);

export function cleanProject(project: PortfolioProject): PortfolioProject {
  const engineering = project.engineering?.map(note => {
    const result = { ...note };
    for (const field of ["title", "summary", "mechanism", "tradeoff", "evidence", "question", "stage"] as const) {
      const value = note[field];
      if (value !== undefined) result[field] = value.trim();
    }
    return result;
  });
  return {
    ...project,
    name: project.name.trim(), pitch: project.pitch.trim(),
    implementation: project.implementation?.trim(), problem: project.problem?.trim(),
    usage: project.usage?.trim(), role: project.role?.trim(), contribution: project.contribution?.trim(),
    decisions: cleanSteps(project.decisions || []),
    architecture: project.architecture && cleanSteps(project.architecture),
    stack: [...new Set(trimList(project.stack))], highlights: trimList(project.highlights), engineering,
  };
}

type WritingIssue = { field: string; message: string };
export function writingIssues(project: PortfolioProject, catalogue: PortfolioProject[]): WritingIssue[] {
  const p = cleanProject(project);
  const issues: WritingIssue[] = [];
  const warn = (field: string, message: string) => issues.push({ field, message });
  if (!p.name || p.name === "新项目") warn("name", "写下项目名称");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(p.slug) || p.slug === "job-radar"
    || p.slug.startsWith("new-project-") || catalogue.some(other => other !== project && other.slug === p.slug)) {
    warn("slug", "换一个可辨认且唯一的网址标识");
  }
  if (!p.pitch || p.pitch === "一句话说明这个项目解决了什么问题。") warn("pitch", "举个例子，谁用它办成了什么事？");
  else if (Array.from(p.pitch).length > PITCH_LIMIT) warn("pitch", "首屏先讲一件事，细节留给下文");
  if (!p.implementation || /[?？]/.test(p.implementation)) warn("implementation", "标题直接写出你们选的做法");
  if (!p.problem) warn("problem", "写出当时最难处理的一种情况");
  if (p.contribution && !p.role) warn("role", "展开讲讲分工，你亲手做了哪几步？");
  if (p.role && !p.contribution) warn("contribution", "用一行概括你负责的部分");
  if (p.stack.length < 3) warn("stack", "列出至少三项实际技术");
  if (p.decisions.length < 4 || p.decisions.some(item => !item.title || !item.detail)
    || new Set(p.decisions.map(item => item.title)).size !== p.decisions.length) {
    warn("decisions", "补全至少四个不同的流程步骤");
  }
  const notes = p.engineering ?? [];
  if (notes.length < 2 || new Set(notes.map(item => item.title)).size !== notes.length
    || notes.some(n => !n.title || /[?？]/.test(n.title) || !n.summary || !n.mechanism
      || n.summary === n.mechanism || !n.tradeoff || !n.evidence)) {
    warn("engineering", "完善至少两个技术点的做法、取舍和验证");
  }
  const topics = notes.filter(n => n.question !== undefined || n.stage !== undefined);
  if (topics.length !== 1 || !topics[0].question?.endsWith("？")
    || !p.decisions.some(step => step.title && step.title === topics[0].stage)) {
    warn("question", "选一个流程步骤，写下以中文问号结尾的关键问题");
  }
  if (!p.highlights.length) warn("highlights", "举一条能复查的测试或使用结果");
  if (!p.related || !catalogue.some(other => other.slug !== p.slug && other.slug === p.related)) {
    warn("related", "选择一个相关阅读项目");
  }
  if ([p.cover, ...p.screenshots.map(item => item.src)].some(path => path?.startsWith("data:"))) {
    warn("cover", "本机图片发布前要替换为站内文件路径");
  }
  return issues;
}
