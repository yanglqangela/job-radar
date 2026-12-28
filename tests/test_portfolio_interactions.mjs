import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGait } from "../web/src/lib/journeyGait.ts";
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

test("gait supports both directions and comes to rest on a complete pose", () => {
  for (const frameTime of [8, 16, 33, 49, 120]) {
    for (const direction of [-1, 1]) {
      const advance = createGait();
      assert.equal(advance(0, frameTime, false).active, false);
      let last;
      let motion = 0;
      for (let i = 0; i < 180; i++) {
        const pose = advance(direction * .025, frameTime, false);
        assert.ok(pose.frame >= 0 && pose.frame < 64 && Number.isInteger(pose.frame));
        assert.ok(pose.left >= 0 && pose.right >= 0 && Math.max(pose.left, pose.right) === 1);
        // A starting foot stays on its mark until the weight transfer has finished.
        if (pose.frame < 48 && last?.frame < 48) {
          const delta = (pose.ground - last.ground + 1.5) % 1 - .5;
          assert.ok(delta * direction > 0);
          motion++;
        }
        last = pose;
      }
      assert.ok(motion > 100);
      for (let i = 0; i < 140; i++) advance(0, frameTime, false);
      const stopped = advance(0, frameTime, false);
      assert.ok([55, 63].includes(stopped.frame));
      assert.equal(stopped.active, false);
      assert.equal(stopped.left + stopped.right, 2);
      assert.equal(advance(.02, frameTime, false).active, true);
      const reduced = advance(.1, frameTime, true);
      assert.equal(reduced.active, false);
      assert.equal(reduced.frame, 55);
    }
  }
});
