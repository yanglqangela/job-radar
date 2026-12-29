import { useState } from "react";
import { Check, ChevronDown, CornerDownRight, PenLine } from "lucide-react";
import type { EngineeringNote, PortfolioData, PortfolioProject } from "../../types.portfolio";
import { chooseQuestion, composePitch, newNote, PITCH_LIMIT, writingIssues } from "../../lib/projectWriting";

type Props = {
  project: PortfolioProject;
  id: string;
  change: (patch: Partial<PortfolioProject>) => void;
};
type WithCatalogue = Props & { catalogue: PortfolioProject[] };

export function WritingReview({ project, catalogue, id }: Omit<WithCatalogue, "change">) {
  const issues = writingIssues(project, catalogue);
  const [open, setOpen] = useState(false);
  function visit(field: string) {
    const target = field === "question" && !project.engineering?.length ? "engineering" : field;
    const container = document.getElementById(id + "-" + target);
    if (!container) return;
    const details = container.closest("details");
    if (details) details.open = true;
    const input = container.matches("input, textarea, select") ? container
      : container.querySelector<HTMLElement>("input, textarea, select, button");
    container.scrollIntoView({ block: "center" });
    input?.focus({ preventScroll: true });
  }
  return <div className="writing-review">
    <button type="button" aria-expanded={open} aria-controls={id + "-review"} onClick={() => setOpen(!open)}>
      <span><PenLine size={16} aria-hidden="true" /> 案例写作检查</span>
      <small>{issues.length ? `${issues.length} 条建议` : "已填齐"} <ChevronDown size={16} aria-hidden="true" /></small>
    </button>
    <div id={id + "-review"} hidden={!open}>
      <p className="pf-editor-help">点建议跳到对应位置。可以先存草稿，发布前再核对个人分工、数据来源和截图。</p>
      {issues.length ? issues.map(({ field, message }) => <button key={field} type="button" onClick={() => visit(field)}>
        <CornerDownRight size={14} aria-hidden="true" />{message}
      </button>) : <p><Check size={16} aria-hidden="true" /> 内容已填齐。再读一遍，哪句话能让面试官看出你亲手做了什么？</p>}
    </div>
  </div>;
}

function PitchComposer({ project, change, id }: Props) {
  const [who, setWho] = useState("");
  const [task, setTask] = useState("");
  const [outcome, setOutcome] = useState("");
  const [undo, setUndo] = useState<string>();
  const pitch = composePitch(who, task, outcome);
  return <details className="pitch-composer">
    <summary>按提示写简介 <ChevronDown size={16} aria-hidden="true" /></summary>
    <p className="pf-editor-help">可以直接在下方写简介。没想好怎么开头？回想一次具体的使用场景，填完这三项试读一句。</p>
    <label className="pf-editor-label">谁在使用
      <input className="pf-editor-input" value={who} onChange={e => setWho(e.target.value)} placeholder="海外采购商" />
    </label>
    <label className="pf-editor-label">要完成什么
      <input className="pf-editor-input" value={task} onChange={e => setTask(e.target.value)} placeholder="在同一封邮件里询问浴室柜和瓷砖" />
    </label>
    <label className="pf-editor-label">得到什么结果
      <input className="pf-editor-input" value={outcome} onChange={e => setOutcome(e.target.value)} placeholder="两支销售团队分别跟进，都能回看原信" />
    </label>
    <output>{pitch || "填完三个短语后，这里会显示完整简介。"}</output>
    <div className="writing-actions">
      <button className="pf-editor-button pf-editor-button--small" type="button" disabled={!pitch || pitch === project.pitch}
        onClick={() => {
          setUndo(project.pitch);
          change({ pitch });
          document.getElementById(id + "-pitch")?.focus();
        }}>{project.pitch ? "替换简介" : "采用简介"}</button>
      {undo !== undefined && project.pitch === pitch && <button type="button" onClick={() => {
        change({ pitch: undo }); setUndo(undefined);
      }}>撤销替换</button>}
    </div>
  </details>;
}

const fields = [
  ["implementation", "核心设计标题", "一句话说清你们最后选的做法", "一封询盘可以分给两支销售团队"],
  ["problem", "业务背景", "哪件事让原来的做法行不通？", "客户有时在一封信里问两类产品，只分给一支团队就会漏掉另一类。有时信里只问交期，连产品都没提。"],
  ["contribution", "分工摘要", "只用一行，写出你亲手做的部分", "和运营一起定分配规则，开发品牌校验和人工分配功能"],
  ["role", "我的职责", "用第一人称讲清你和同事各做了什么", "我和运营一起定了哪些来信要人工确认。我写了品牌校验逻辑，也做了让运营手动分配询盘的功能。"],
  ["usage", "实际使用", "可选。有真实使用记录再写", "挑一条实际反馈，讲讲当时发生了什么，你后来改了哪里。"],
] as const;

export function CaseWriting({ project, change, id }: Props) {
  const count = Array.from(project.pitch.trim()).length;
  return <div className="case-writing">
    <PitchComposer project={project} change={change} id={id} />
    <label className="pf-editor-label" htmlFor={id + "-pitch"}>
      项目简介 <small data-long={count > PITCH_LIMIT}>{count} 字 · 建议在 {PITCH_LIMIT} 字内</small>
    </label>
    <textarea className="pf-editor-input" rows={3} id={id + "-pitch"} value={project.pitch}
      onChange={e => change({ pitch: e.target.value })} placeholder="采购商发一封邮件就能同时问浴室柜和瓷砖。两支销售团队各自跟进，都能查到原信。" />
    {fields.map(([field, title, hint, example]) =>
      <label className="pf-editor-label" key={field}>{title}<small>{hint}</small>
        <textarea className="pf-editor-input" id={id + "-" + field} rows={field === "problem" ? 4 : 2}
          value={project[field] || ""} onChange={e => change({ [field]: e.target.value })} placeholder={example} />
      </label>)}
    <label className="pf-editor-label">验证与边界<small>每行一条。区分测试和线上结果，数字注明统计范围</small>
      <textarea className="pf-editor-input" rows={4} id={id + "-highlights"} value={project.highlights.join("\n")}
        placeholder="翻译失败时，销售仍能打开原信复核。"
        onChange={e => change({ highlights: e.target.value.split("\n") })} />
    </label>
  </div>;
}

export function CasePreview({ project, change, id, catalogue }: WithCatalogue) {
  return <>
    <label className="pf-editor-label">相关阅读
      <select className="pf-editor-input" id={id + "-related"} value={project.related || ""}
        onChange={event => change({ related: event.target.value })}>
        <option value="">选择另一个案例</option>
        {catalogue.filter(p => p.slug !== project.slug).map((p, index) =>
          <option value={p.slug} key={index}>{p.name || p.slug}</option>)}
      </select>
    </label>
    <aside className="case-writing-preview" aria-label="展厅文案预览">
      <small>展厅文案预览</small>
      <h4>{project.name || "项目名称"}</h4>
      <p>{project.pitch || "简介会显示在这里。"}</p>
      {project.contribution && <strong>{project.contribution}</strong>}
      <span>{[...new Set(project.stack.map(s => s.trim()).filter(Boolean))].slice(0, 4).join(" · ")}</span>
    </aside>
  </>;
}

const noteFields = [
  ["summary", "结论", "遇到这种情况，你们最后怎么处理？"],
  ["mechanism", "实现机制", "拿一条输入举例，程序检查了哪些信息，接着怎么处理？"],
  ["tradeoff", "设计取舍", "当时还考虑过什么做法？现在的方案有什么代价？"],
  ["evidence", "验证依据", "用哪条测试、哪段代码或哪张截图能核对这个结论？写出具体结果。"],
] as const;

export function TechnicalWriting({ project, change, id }: Props) {
  const notes = project.engineering || [];
  const active = Math.max(0, notes.findIndex(note => note.question !== undefined));
  const topic = notes[active];
  function update(index: number, patch: Partial<EngineeringNote>) {
    change({ engineering: notes.map((n, i) => i === index ? { ...n, ...patch } : n) });
  }
  return <section className="editor-notes technical-writing" id={id + "-engineering"} aria-label="技术解析">
    <div className="pf-editor-subhead">
      <h4>技术解析</h4>
      <button type="button" className="pf-editor-button pf-editor-button--small"
        onClick={() => {
          change({ engineering: [...notes, newNote()] });
          requestAnimationFrame(() => {
            const row = document.getElementById(id + "-note-" + notes.length);
            if (row instanceof HTMLDetailsElement) {
              row.open = true;
              row.querySelector("input")?.focus();
            }
          });
        }}>添加技术点</button>
    </div>
    <p className="pf-editor-help">选至少两个你能讲清楚的技术细节。挑一个放在概览里，想想面试官听到这里最可能追问什么。</p>
    <div id={id + "-question"} className="technical-question">
      {topic ? <>
        <label className="pf-editor-label">关键问题
          <input className="pf-editor-input" value={topic.question || ""} placeholder="邮件里没提品牌，这封询盘该交给谁？"
            onChange={event => update(active, { question: event.target.value })} />
        </label>
        <div className="writing-pair">
          <label className="pf-editor-label">对应步骤
            <select className="pf-editor-input" value={topic.stage || ""} onChange={event => update(active, { stage: event.target.value })}>
              <option value="">选择已填写的流程步骤</option>
              {project.decisions.map((item, i) => item.title.trim() &&
                <option key={i} value={item.title}>{item.title}</option>)}
            </select>
          </label>
          <label className="pf-editor-label">关联技术点
            <select className="pf-editor-input" value={active}
              onChange={event => change({ engineering: chooseQuestion(notes, Number(event.target.value)) })}>
              {notes.map((n, i) => <option key={i} value={i}>{i+1} · {n.title || "待命名"}</option>)}
            </select>
          </label>
        </div>
      </> : <p>添加第一个技术点后，即可关联业务流程和关键问题。</p>}
    </div>
    {notes.map((note, i) => <details key={i} className="technical-note" id={id + "-note-" + i}>
      <summary>{String(i + 1).padStart(2, "0")}　{note.title || "新技术点"} <ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="writing-pair">
        <label className="pf-editor-label">标题
          <input className="pf-editor-input" value={note.title} placeholder="根据原信核对品牌归属"
            onChange={event => update(i, { title: event.target.value })} />
        </label>
        <label className="pf-editor-label">技术方向
          <select className="pf-editor-input" value={note.track}
            onChange={event => update(i, { track: event.target.value as EngineeringNote["track"] })}>
            <option>后端开发</option><option>Agent 开发</option>
          </select>
        </label>
      </div>
      {noteFields.map(([field, label, hint]) =>
        <label className="pf-editor-label" key={field}>{label}
          <textarea className="pf-editor-input" value={note[field] || ""} placeholder={hint} rows={3}
            onChange={event => update(i, { [field]: event.target.value })} />
        </label>)}
      <button type="button" className="pf-editor-remove" onClick={() => {
        if (note.title && !window.confirm("移除这个技术点及其说明？")) return;
        const remaining = notes.filter((_, index) => index !== i);
        if (i === active && remaining.length && (note.question || note.stage)) {
          remaining[0] = { ...remaining[0], question: note.question, stage: note.stage };
        }
        change({ engineering: remaining });
      }}>移除技术点</button>
    </details>)}
  </section>;
}
type FeaturedList = NonNullable<PortfolioData["hero"]["featured"]>;

export function FeaturedEditor({ projects, featured, change }: {
  projects: PortfolioProject[]; featured: FeaturedList; change: (featured: FeaturedList) => void;
}) {
  function update(i: number, patch: Partial<FeaturedList[number]>) {
    change(featured.map((item, j) => j === i ? { ...item, ...patch } : item));
  }
  return <section className="editor-notes" aria-label="首页代表项目">
    <div className="pf-editor-subhead"><h4>首页代表项目</h4></div>
    <p className="pf-editor-help">选两个已写明个人职责的项目，尽量让人看到你做过的两种不同工作。每个项目写两行，每行建议不超过 10 字。</p>
    {featured.map((item, index) => <details key={index} className="technical-note">
      <summary>0{index + 1}　{item.label || "选择代表项目"} <ChevronDown size={16} aria-hidden="true" /></summary>
      <label className="pf-editor-label">关联项目
        <select className="pf-editor-input" value={item.slug} onChange={event => {
          const project = projects.find(p => p.slug === event.target.value);
          if (project) update(index, { slug: project.slug, label: project.name.split(" · ")[0], focus: "", lines: ["", ""] });
        }}>
          <option disabled value="">选择项目</option>
          {projects.filter(p => p.slug && p.name && p.role?.trim()).map(p =>
            <option key={p.slug} value={p.slug} disabled={featured.some((f, i) => i !== index && f.slug === p.slug)}>{p.name}</option>)}
        </select>
      </label>
      <div className="writing-pair">
        <label className="pf-editor-label">首页短名称
          <input className="pf-editor-input" value={item.label} onChange={e => update(index,{ label: e.target.value })} />
        </label>
        <label className="pf-editor-label">个人分工
          <input className="pf-editor-input" value={item.focus} placeholder="询盘分配规则与开发" onChange={e => update(index,{ focus: e.target.value })} />
        </label>
      </div>
      {item.lines.map((line, j) => <label className="pf-editor-label" key={j}>
        {j ? "第二行 · 结果或关键问题" : "第一行 · 具体场景"}　{Array.from(line).length} 字
        <input className="pf-editor-input" value={line} placeholder={j ? "两支团队各自跟进" : "一封邮件问两类产品"}
          onChange={e => update(index, { lines: item.lines.map((value, k) => k === j ? e.target.value : value) })} />
      </label>)}
      {(!item.focus.trim() || !item.label.trim() || item.lines.some(line => !line.trim())
        || !projects.some(p => p.slug === item.slug && p.role?.trim())) &&
        <p className="pf-editor-help">请核对项目、个人职责、短名称、分工和两行简介。</p>}
    </details>)}
  </section>;
}
