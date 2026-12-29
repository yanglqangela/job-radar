import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildJourneyStops } from "../web/src/lib/portfolioJourney.ts";
import { projectSkills, skillSource } from "../web/src/lib/skillGallery.ts";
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
  for (const field of ["slug", "pitch", "implementation", "decisions", "engineering", "question", "related"]) {
    assert.ok(fields.includes(field), field);
  }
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
