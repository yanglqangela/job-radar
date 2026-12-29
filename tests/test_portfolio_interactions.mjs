import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGait } from "../web/src/lib/journeyGait.ts";
import { projectSkills, skillSource } from "../web/src/lib/skillGallery.ts";
import {
  chooseQuestion, cleanProject, composePitch, newNote, newProject, updateSteps, writingIssues,
} from "../web/src/lib/projectWriting.ts";

const { projects } = JSON.parse(readFileSync(
  new URL("../web/public/data/portfolio.json", import.meta.url), "utf8",
));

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

test("return navigation and touch jitter never start a backwards stride", () => {
  const gait = createGait();
  for (let i = 0; i < 180; i++) {
    const pose = gait(i % 2 ? -.04 : .002, 16, false);
    assert.equal(pose.active, false);
    assert.equal(pose.state, "still");
    assert.ok(pose.frame >= 120 && pose.frame < 128);
    assert.equal(pose.ground, 0);
  }
});

test("a single tap has a distinct departure, a forward step and a two-foot landing", () => {
  for (const dt of [8, 16, 33, 49, 75]) {
    const gait = createGait();
    const seen = new Set();
    let elapsed = 0;
    let pose;
    do {
      pose = gait(elapsed ? 0 : 1, dt, false);
      assert.ok(Number.isInteger(pose.frame) && pose.frame >= 0 && pose.frame < 128);
      seen.add(pose.state);
      elapsed += dt;
    } while (pose.active && elapsed < 2000);
    assert.deepEqual([...seen], ["start", "stride", "settle", "still"]);
    assert.ok(elapsed >= 1300 && elapsed < 1450);
    assert.equal(pose.frame, 120);
    assert.ok(Math.abs(pose.ground - 1) < 1e-6);
  }
});

test("the stride cannot run in reverse, including a change of mind mid-step", () => {
  for (const dt of [8, 16, 33, 49, 120]) {
    for (const turn of [2, 14, 25, 60, 183]) {
      const gait = createGait();
      let previous;
      for (let i = 0; i < turn + 150; i++) {
        const pose = gait(i < turn ? .025 : -.08, dt, false);
        if (previous?.state === "stride" && pose.state === "stride") {
          assert.ok((pose.frame - previous.frame + 60) % 60 <= 6);
        }
        if (previous?.state === "settle" && pose.state === "settle") {
          assert.ok(pose.frame >= previous.frame);
        }
        if (previous) assert.ok(pose.ground >= previous.ground && pose.ground - previous.ground < .1);
        if ((i - turn) * Math.min(dt, 80) > 1000) assert.equal(pose.active, false);
        previous = pose;
      }
    }
  }
});

test("the floor follows the support foot and holds still after a short step", () => {
  const gait = createGait();
  for (let step = 0; step < 2; step++) {
    const anchor = gait(0, 20, false).ground;
    const offset = step ? -.024 : .024;
    let pose;
    for (let i = 0; i < 20; i++) pose = gait(i === 0 ? .06 : 0, 20, false);
    assert.ok(Math.abs(pose.ground - anchor - (.297 - offset) / 1.164) < 1e-6);
    for (let i = 0; i < 24; i++) pose = gait(0, 20, false);
    assert.ok(Math.abs(pose.ground - anchor - (.582 - 2 * offset) / 1.164) < 1e-6);
    assert.equal(pose.active, false);
    assert.deepEqual(gait(-1, 32, false), pose);
    assert.deepEqual(gait(0, 240, false), pose);
  }
});

test("motion preferences and a long suspended frame reset the actor", () => {
  const gait = createGait();
  for (const [dt, reduce] of [[16, true], [1800, false]]) {
    assert.ok(gait(.25, 16, false).active);
    assert.deepEqual(gait(.3, dt, reduce), { state: "still", active: false, frame: 120, ground: 0 });
  }
});

test("departures alternate legs and land on the matching support foot", () => {
  const gait = createGait();
  for (const left of [false, true, false, true]) {
    const poses = [gait(1, 16, false)];
    for (let n = 0; n < 100; n++) poses.push(gait(0, 16, false));
    assert.ok(poses.every(p => p.frame >= 0 && p.frame < 144 && Number.isInteger(p.frame)));
    assert.equal(poses[0].frame, left ? 128 : 60);
    assert.equal(Math.floor(poses.find(p => p.state === "stride").frame / 30), Number(left));
    assert.equal(poses.find(p => p.state === "settle").frame >= 100, !left);
    assert.ok(poses.at(-1).frame >= 120 && poses.at(-1).frame < 128);
  }
});

test("the Skill gallery points to public definitions and has artwork for each entry", () => {
  assert.equal(new Set(projectSkills.map(s => s.id)).size, projectSkills.length);
  for (const skill of projectSkills) {
    assert.equal(skillSource(skill), `https://github.com/yanglqangela/yanglqangela/blob/main/skills/${skill.id}/SKILL.md`);
    const asset = new URL(`../web/public/assets/skills/${skill.model}.webp`, import.meta.url);
    assert.equal(readFileSync(asset).toString("ascii", 8, 12), "WEBP");
  }
});
