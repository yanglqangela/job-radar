// node --experimental-strip-types --test tests/test_rag.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { buildIndex, search, tokenize } from "../web/src/lib/bm25.ts";
import { buildIndexFor, buildMessages, retrieve } from "../web/src/lib/rag.ts";

const profile = {
  sections: {
    projects: [{ id: "cache", title: "缓存服务", lines: ["用 Python 实现过期清理"] }],
  },
  matchProfile: { skills: ["Python"] },
};
const digest = {
  jobs: [
    { id: "api", company: "测试甲", title: "接口开发", skills: ["Python"] },
    { id: "ux", company: "测试乙", title: "界面设计", summary: "制作交互原型" },
  ],
};
const index = buildIndexFor(profile, digest);

test("中文按相邻双字切分，混合查询优先返回同时命中中文和技术名的项目", () => {
  assert.deepEqual(tokenize("缓存服务ＰｙＴｈｏｎ C++"), ["缓存", "存服", "服务", "python", "c++"]);
  const hits = search(index, "缓存 PYTHON");
  assert.deepEqual(hits.map(({ chunk }) => chunk.id), ["cache", "api"]);
  assert.ok(hits[0].score > hits[1].score);
  assert.deepEqual(search(index, "缓存 PYTHON", 1), hits.slice(0, 1));
});

test("同一来源的多个命中块保留，来源列表按编号去重并采用排名最高的标签", () => {
  const blocks = buildIndex([
    { id: "a", kind: "projects", label: "附录", text: "Redis" },
    { id: "a", kind: "projects", label: "Redis", text: "Redis" },
    { id: "b", kind: "work", label: "维护", text: "Redis" },
  ]);
  const { hits, sources } = retrieve(blocks, "redis");
  assert.equal(hits.length, 3);
  assert.deepEqual(sources, [{ id: "a", label: "Redis" }, { id: "b", label: "维护" }]);
});

test("没有命中时明确提示缺少资料，不用其他岗位或项目填充上下文", () => {
  const question = "量子光学";
  const { hits, sources } = retrieve(index, question);
  assert.deepEqual(hits, []);
  assert.deepEqual(sources, []);
  const [system, user] = buildMessages(profile, hits, question, []);
  assert.match(system.content, /没有检索到相关资料/);
  assert.doesNotMatch(system.content, /测试甲|测试乙|接口开发|交互原型|缓存服务/);
  assert.deepEqual(user, { role: "user", content: question });
});

test("系统消息只带前 30 个技能，按排名组装资料并截到 12000 字符", () => {
  const skills = Array.from({ length: 31 }, (_, i) => `技能${i + 1}`);
  const hits = [
    { chunk: { label: "首条", text: "甲".repeat(12000) } },
    { chunk: { label: "次条", text: "超出限制" } },
  ];
  const [system] = buildMessages({ matchProfile: { skills } }, hits, "介绍项目", []);
  assert.equal(system.role, "system");
  assert.equal(system.content.length, 12000);
  assert.match(system.content, /技能30\n/);
  assert.match(system.content, /\[1\] 首条\n甲+$/);
  assert.doesNotMatch(system.content, /技能31|次条/);
});

test("历史只保留最近四条，每条截到 2000 字符，当前问题单独放在末尾", () => {
  const history = Array.from({ length: 6 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: String(i).repeat(2001),
  }));
  const messages = buildMessages(profile, [], "继续", history);
  assert.deepEqual(messages.slice(1), [
    { role: "user", content: "2".repeat(2000) },
    { role: "assistant", content: "3".repeat(2000) },
    { role: "user", content: "4".repeat(2000) },
    { role: "assistant", content: "5".repeat(2000) },
    { role: "user", content: "继续" },
  ]);
});
