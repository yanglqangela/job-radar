import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildJourneyStops } from "../web/src/lib/portfolioJourney.ts";
import { projectSkills, skillSource } from "../web/src/lib/skillGallery.ts";
import { casePoints, linkForDirection, resumeModel, resumeSelection, selectedDirection } from "../web/src/lib/resume.ts";
import {
  chooseQuestion, cleanProject, composePitch, newNote, newProject, updateSteps, writingIssues,
} from "../web/src/lib/projectWriting.ts";

const portfolio = JSON.parse(readFileSync(
  new URL("../web/public/data/portfolio.json", import.meta.url), "utf8",
));
const { projects } = portfolio;

test("a new case starts empty and examples are never exported as content", () => {
  const project = newProject();
  assert.equal(project.pitch, "");
  assert.equal(project.name, "");
  assert.equal(newNote().evidence, "");
  assert.equal(composePitch("运营", "核对原文", " "), "");
  assert.equal(composePitch(" 运营 ", "核对原文。", " 由本人确认， "), "运营核对原文，由本人确认。");
  const fields = writingIssues(project, [...projects, project]).map(issue => issue.field);
  for (const field of ["slug", "pitch", "strengths", "technicalStrengths", "problem", "approach", "outcome", "implementation", "decisions", "architecture", "engineering", "question", "related"]) {
    assert.ok(fields.includes(field), field);
  }
});

test("each resume reads the chosen projects and a different pair of verified highlights", () => {
  const pm = resumeModel(portfolio, "product");
  const dev = resumeModel(portfolio, "engineering");
  assert.notEqual(pm.headline, dev.headline);
  assert.notDeepEqual(pm.projects, dev.projects);
  assert.notDeepEqual(pm.work[0].bullets, dev.work[0].bullets);
  for (const model of [pm, dev]) {
    assert.deepEqual(model.projects.map(p => p.slug), portfolio.hero.resumeProjects[model.direction]);
    for (const item of model.projects) {
      const source = projects.find(p => p.slug === item.slug);
      assert.deepEqual(item.points, model.direction === "product" ? source.strengths : source.technicalStrengths);
      assert.equal(item.points.length, 2);
    }
  }
  const modified = structuredClone(portfolio);
  modified.projects.find(p => p.slug === pm.projects[0].slug).strengths[0].detail += "已修改";
  assert.notDeepEqual(pm.projects, resumeModel(modified, "product").projects);
  assert.deepEqual(dev, resumeModel(modified, "engineering"));
});

test("old entries and renamed or withdrawn projects have safe fallbacks", () => {
  const draft = structuredClone(portfolio);
  const first = draft.projects[0];
  draft.hero.resumeProjects.product = [first.slug, "removed", first.slug];
  assert.deepEqual(resumeSelection(draft, "product"), [first]);
  delete first.technicalStrengths;
  assert.deepEqual(casePoints(first, "engineering"), first.strengths);
  delete first.strengths;
  assert.deepEqual(casePoints(first, "product"), []);
  delete draft.hero.resumeProjects;
  assert.deepEqual(resumeSelection(draft, "product").map(p => p.slug), draft.hero.featured.map(item => item.slug));
});

test("direction follows filters without rewriting the engineering tab's track", () => {
  const path = linkForDirection("/project/sample?track=agent&category=learning", "engineering");
  const query = new URL(path, "https://example.org").searchParams;
  assert.equal(selectedDirection(query), "engineering");
  assert.equal(query.get("track"), "agent");
  assert.equal(query.get("category"), "learning");
  assert.equal(selectedDirection(new URLSearchParams("focus=invalid")), "product");
});

test("editor normalizes optional comparisons and warns on partial data", () => {
  const p = structuredClone(projects[0]);
  const row = { metric: " P95 ", before: " 8 ms ", after: " " };
  p.engineering[0].comparison = [row, { metric: "", before: "", after: "" }];
  const catalogue = [p, ...projects.slice(1)];
  assert.deepEqual(writingIssues(p, catalogue).map(issue => issue.field), ["engineering"]);
  row.after = " 5 ms ";
  assert.deepEqual(writingIssues(p, catalogue), []);
  assert.deepEqual(cleanProject(p).engineering[0].comparison, [{ metric: "P95", before: "8 ms", after: "5 ms" }]);
  assert.equal(p.engineering[0].comparison.length, 2);
});

test("editor flags incomplete and repeated highlights for each direction", () => {
  const p = structuredClone(projects[0]);
  p.strengths[1].title = p.strengths[0].title;
  p.technicalStrengths[1].detail = " ";
  assert.deepEqual(writingIssues(p, [p, ...projects.slice(1)]).map(issue => issue.field), ["strengths", "technicalStrengths"]);
});

test("the editor keeps a concrete story without a separate attribution field", () => {
  const project = { ...projects[0], role: "", contribution: "", approach: "  核对版本  ", outcome: "  旧合同不能签。 " };
  const list = [project, ...projects.slice(1)];
  assert.deepEqual(writingIssues(project, list), []);
  const clean = cleanProject(project);
  assert.equal(clean.approach, "核对版本");
  assert.equal(clean.outcome, "旧合同不能签。");
  project.outcome = project.approach;
  assert.deepEqual(writingIssues(project, list).map(issue => issue.field), ["outcome"]);
});

test("published cases use the same fields and review rules as the editor", () => {
  for (const p of projects) {
    assert.deepEqual(writingIssues(p, projects), [], p.slug);
  }
  const sample = { ...projects[0], stack: [" Python ", "", "Python", "React"] };
  assert.deepEqual(cleanProject(sample).stack, ["Python", "React"]);
  const fields = writingIssues(sample, [...projects, sample]).map(item => item.field);
  assert.ok(fields.includes("stack") && fields.includes("slug"));
});

test("a question follows a renamed step, can be reassigned and needs review after deletion", () => {
  const p = structuredClone(projects[0]);
  const original = p.engineering.find(note => note.question);
  const reassigned = chooseQuestion(p.engineering, 1);
  assert.equal(reassigned[1].question, original.question);
  assert.equal(reassigned.filter(n => "question" in n).length, 1);
  p.engineering = reassigned;
  const steps = p.decisions.map(step => step.title === original.stage ? { ...step, title: "核对报价" } : step);
  Object.assign(p, updateSteps(p, steps));
  assert.equal(p.engineering[1].stage, "核对报价");
  Object.assign(p, updateSteps(p, steps.filter(step => step.title !== "核对报价")));
  assert.equal(p.engineering[1].stage, "");
  assert.ok(writingIssues(p, [p, ...projects.slice(1)]).some(issue => issue.field === "question"));
});

test("each timeline stop has a single still exhibit and a readable date and organization", () => {
  const [intro, ...stops] = buildJourneyStops(portfolio);
  assert.equal(intro.key, "introduction");
  assert.deepEqual(stops.map(stop => stop.study), ["learning", "research", "sleep-watch", "ceramics"]);
  assert.equal(stops.at(-1).organization, "水华未来科技有限公司");
  const rewritten = structuredClone(portfolio);
  rewritten.timeline.items.find(item => item.org.includes("水华")).bullets = ["换一种方式介绍产品工作"];
  assert.equal(buildJourneyStops(rewritten).at(-1).study, "ceramics");
  for (const stop of stops) {
    assert.ok(stop.period && stop.organization && stop.description);
    for (const size of ["", "-sm"]) {
      const asset = new URL(`../web/public/assets/gallery/${stop.study}${size}.webp`, import.meta.url);
      assert.equal(readFileSync(asset).toString("ascii", 8, 12), "WEBP");
    }
  }
});

test("new entries get a relevant study even when dates or roles are missing", () => {
  const timeline = { items: [
    { org: "云服务", kind: "work", period: "2025.09 — 2026.01", bullets: ["改进部署流程"] },
    { org: "研究所", kind: "work", period: "2025.02", role: "穿戴设备开发" },
    { org: "大学", kind: "education" },
    { org: " ", kind: "education" },
  ] };
  const stops = buildJourneyStops({ ...portfolio, timeline }).slice(1);
  assert.deepEqual(stops.map(stop => stop.study), ["learning", "sleep-watch", "workflow"]);
  assert.equal(stops[0].title, "大学");
  assert.equal(stops[0].organization, undefined);
  assert.equal(stops.at(-1).description, "改进部署流程");
  assert.equal(timeline.items[0].org, "云服务");
});

test("the Skill gallery points to public definitions and has artwork for each entry", () => {
  assert.equal(new Set(projectSkills.map(s => s.id)).size, projectSkills.length);
  for (const skill of projectSkills) {
    assert.equal(skillSource(skill), `https://github.com/yanglqangela/yanglqangela/blob/main/skills/${skill.id}/SKILL.md`);
    const asset = new URL(`../web/public/assets/skills/${skill.model}.webp`, import.meta.url);
    assert.equal(readFileSync(asset).toString("ascii", 8, 12), "WEBP");
  }
});
