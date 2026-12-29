import { useState } from "react";
import { Check, ChevronDown, CornerDownRight, PenLine } from "lucide-react";
import { engineeringTracks, type EngineeringNote, type PortfolioData, type PortfolioProject } from "../../types.portfolio";
import { chooseQuestion, composePitch, newNote, PITCH_LIMIT, writingIssues } from "../../lib/projectWriting";
import { directions, resumeSelection } from "../../lib/resume";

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
    const details = container.closest<HTMLDetailsElement>("details");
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
      <p className="pf-editor-help">点建议跳到对应位置。可以先存草稿，发布前再核对具体做法、测试结果和截图。</p>
      {issues.length ? issues.map(({ field, message }) => <button key={field} type="button" onClick={() => visit(field)}>
        <CornerDownRight size={14} aria-hidden="true" />{message}
      </button>) : <p><Check size={16} aria-hidden="true" /> 内容已填齐。再读一遍，面试时你会这样讲吗？</p>}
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
    <summary>试写项目概述 <ChevronDown size={16} aria-hidden="true" /></summary>
    <p className="pf-editor-help">简历开头用一句话串起使用者和主要业务。表单只会拼接你输入的短语，采用后可以继续改写。</p>
    <label className="pf-editor-label">谁在用
      <input className="pf-editor-input" value={who} onChange={e => setWho(e.target.value)} placeholder="海外采购商" />
    </label>
    <label className="pf-editor-label">业务从哪里开始
      <input className="pf-editor-input" value={task} onChange={e => setTask(e.target.value)} placeholder="按地区选购卫浴和瓷砖" />
    </label>
    <label className="pf-editor-label">谁完成后续工作
      <input className="pf-editor-input" value={outcome} onChange={e => setOutcome(e.target.value)} placeholder="销售在后台接收询价并跟进客户" />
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
  ["problem", "难点", "当时卡在什么地方？举一个原来的做法处理不了的例子", "卫浴和瓷砖共用一个收件箱。要是每封信只能选一个品牌，就会漏掉另一半需求。"],
  ["approach", "做法", "像面试时一样，讲清楚你做了什么判断，具体怎么改", "我把原信里的产品名当作分配依据。两类都提到就分给两组，没提产品时先请运营核对。"],
  ["outcome", "结果", "改完发生了什么？注明是测试、演示还是实际使用，不必凑数字", "现在两组销售能读同一封原信，分别记录进度。翻译失败时也能直接回信。"],
  ["implementation", "案例标题", "挑一个值得展开的难点，用一句话说清选择", "一封来信，两边分别跟进"],
  ["usage", "实际使用", "可选。有真实使用记录再写", "挑一条实际反馈，讲讲当时发生了什么，你后来改了哪里。"],
] as const;

function StrengthEditor({ project, change, id, fieldName }: Props & { fieldName: "strengths" | "technicalStrengths" }) {
  const tech = fieldName === "technicalStrengths";
  const points = [0, 1].map(i => project[fieldName]?.[i] || { title: "", detail: "" });
  function editPoint(index: number, field: "title" | "detail", value: string) {
    change({ [fieldName]: points.map((point, i) => i === index ? { ...point, [field]: value } : point) });
  }
  const example = tech ? [
    ["区域查询", "用关联表保存商品和地区的关系，按国家筛选可见商品，再批量查询颜色与图片。"],
    ["邮件入库", "先保存原信，后台再翻译和提取线索。单条写入出错时只回滚这一条。"],
  ] : [
    ["分地区上架", "多个市场共用一份商品资料，运营按地区设置可见范围，上新无需重新部署官网。"],
    ["跨品牌询盘", "同一条询盘可以进入两个品牌的列表。只问交期时，留给运营核对原信。"],
  ];
  return <details id={id + "-" + fieldName} className="technical-note">
    <summary>{tech ? "技术简历" : "产品简历"} · {points.filter(p => p.title && p.detail).length}/2 个亮点
      <ChevronDown size={16} aria-hidden="true" /></summary>
    <p className="pf-editor-help">{tech ? "讲实现、异常处理和验证方法。说明测试用的输入和观察到的结果。" : "讲用户遇到了什么问题，你怎么确定规则，用什么验收。"}</p>
    {points.map((point, i) => <fieldset key={i}>
      <label className="pf-editor-label">亮点 {i + 1} 的标题
        <input className="pf-editor-input" value={point.title} id={id + "-" + fieldName + "-title-" + i}
          onChange={e => editPoint(i, "title", e.target.value)} placeholder={example[i][0]} />
      </label>
      <label className="pf-editor-label">做法与效果
        <textarea className="pf-editor-input" rows={3} value={point.detail} id={id + "-" + fieldName + "-detail-" + i}
          onChange={e => editPoint(i, "detail", e.target.value)} placeholder={example[i][1]} />
      </label>
    </fieldset>)}
  </details>;
}

export function CaseWriting({ project, change, id }: Props) {
  const count = Array.from(project.pitch.trim()).length;
  return <div className="case-writing">
    <PitchComposer project={project} change={change} id={id} />
    <label className="pf-editor-label" htmlFor={id + "-pitch"}>
      项目概述 <small data-long={count > PITCH_LIMIT}>{count} 字 · 建议在 {PITCH_LIMIT} 字内</small>
    </label>
    <textarea className="pf-editor-input" rows={3} id={id + "-pitch"} value={project.pitch}
      onChange={e => change({ pitch: e.target.value })} placeholder="海外采购商按地区选购卫浴和瓷砖，销售在后台接收询价并跟进客户。" />
    <StrengthEditor project={project} change={change} id={id} fieldName="strengths" />
    <StrengthEditor project={project} change={change} id={id} fieldName="technicalStrengths" />
    <p className="pf-editor-help">选一件事展开讲。用自己的口吻还原怎么发现问题、为什么这么改、后来发生了什么。</p>
    {fields.map(([field, title, hint, example]) =>
      <label className="pf-editor-label" key={field}>{title}<small>{hint}</small>
        <textarea className="pf-editor-input" id={id + "-" + field} rows={field === "implementation" ? 2 : 4}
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
    <aside className="case-writing-preview" aria-label="项目手记预览">
      <small>项目手记预览</small>
      <h4>{project.name || "项目名称"}</h4>
      <p>{project.pitch || "简介会显示在这里。"}</p>
      {(["strengths", "technicalStrengths"] as const).map(field => <div key={field}>
        <small>{field === "strengths" ? "产品简历" : "技术简历"}</small>
        {project[field]?.map(({ title, detail }, i) => <p key={i}>
          <strong>{title || `亮点 ${i + 1}`}</strong>{detail || "还没写"}
        </p>)}
      </div>)}
      {fields.slice(0, 3).map(([field, title]) => <p key={field}>
        <strong>{title}</strong>{project[field]?.trim() || "还没写"}
      </p>)}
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
            {engineeringTracks.map(({ id, label }) => <option key={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {noteFields.map(([field, label, hint]) =>
        <label className="pf-editor-label" key={field}>{label}
          <textarea className="pf-editor-input" value={note[field] || ""} placeholder={hint} rows={3}
            onChange={event => update(i, { [field]: event.target.value })} />
        </label>)}
      <div className="pf-editor-subhead">
        <h4>前后对比（选填）</h4>
        <button type="button" className="pf-editor-button pf-editor-button--small" onClick={() =>
          update(i, { comparison: [...(note.comparison || []), { metric: "", before: "", after: "" }] })}>
          添加指标
        </button>
      </div>
      {!!note.comparison?.length && <p className="pf-editor-help">两列使用相同单位。在验证依据里写清样本、环境和测量范围。</p>}
      {note.comparison?.map((row, rowIndex) =>
        <div key={rowIndex} role="group" aria-label={`第 ${rowIndex + 1} 项对比`}>
          <label className="pf-editor-label">指标
            <input className="pf-editor-input" value={row.metric} placeholder="样板间接口 P95"
              onChange={event => update(i, { comparison: note.comparison?.map((r, k) =>
                k === rowIndex ? { ...r, metric: event.target.value } : r) })} />
          </label>
          <div className="writing-pair">
            {(["before", "after"] as const).map(field => <label key={field} className="pf-editor-label">
              {field === "before" ? "改动前" : "改动后"}
              <input className="pf-editor-input" value={row[field]}
                onChange={event => update(i, { comparison: note.comparison?.map((r, k) =>
                  k === rowIndex ? { ...r, [field]: event.target.value } : r) })} />
            </label>)}
          </div>
          <button type="button" className="pf-editor-remove" onClick={() =>
            update(i, { comparison: note.comparison?.filter((_, k) => k !== rowIndex) })}>移除这项对比</button>
        </div>)}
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
type ResumeProjects = NonNullable<PortfolioData["hero"]["resumeProjects"]>;

export function ResumeChoices({ data, change }: { data: PortfolioData; change: (next: ResumeProjects) => void }) {
  return <section className="editor-notes" aria-label="简历代表项目">
    <div className="pf-editor-subhead"><h4>简历代表项目</h4></div>
    <p className="pf-editor-help">两版各选最多三个，按顺序展示。项目概述共用，亮点按岗位读取。发布后，通过「复制简历链接」分享对应方向。</p>
    {(["product", "engineering"] as const).map(direction => {
      const chosen = resumeSelection(data, direction).map(p => p.slug);
      return <details key={direction} className="technical-note">
        <summary>{directions[direction]}<ChevronDown size={16} aria-hidden="true" /></summary>
        {[0, 1, 2].map(i => <label key={i} className="pf-editor-label">项目 {i + 1}
          <select className="pf-editor-input" value={chosen[i] || ""} onChange={event => {
            const next = chosen.slice();
            const slug = event.target.value;
            const previous = next.indexOf(slug);
            if (previous !== -1) next[previous] = next[i];
            next[i] = slug;
            change({ ...data.hero.resumeProjects, [direction]: next.filter(Boolean) });
          }}>
            <option value="">不展示</option>
            {data.projects.filter(p => p.slug && p.name).map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>)}
      </details>;
    })}
  </section>;
}

export function FeaturedEditor({ projects, featured, change }: {
  projects: PortfolioProject[]; featured: FeaturedList; change: (featured: FeaturedList) => void;
}) {
  function update(i: number, patch: Partial<FeaturedList[number]>) {
    change(featured.map((item, j) => j === i ? { ...item, ...patch } : item));
  }
  return <section className="editor-notes" aria-label="首页代表项目">
    <div className="pf-editor-subhead"><h4>首页代表项目</h4></div>
    <p className="pf-editor-help">选两个项目展示在首页。简历的项目顺序可以另选，下面的短名称、主题和两行短句用在个人展厅。</p>
    {featured.map((item, index) => <details key={index} className="technical-note">
      <summary>0{index + 1}　{item.label || "选择代表项目"} <ChevronDown size={16} aria-hidden="true" /></summary>
      <label className="pf-editor-label">关联项目
        <select className="pf-editor-input" value={item.slug} onChange={event => {
          const project = projects.find(p => p.slug === event.target.value);
          if (project) update(index, { slug: project.slug, label: project.name.split(" · ")[0], focus: "", lines: ["", ""] });
        }}>
          <option disabled value="">选择项目</option>
          {projects.filter(p => p.slug && p.name).map(p =>
            <option key={p.slug} value={p.slug} disabled={featured.some((f, i) => i !== index && f.slug === p.slug)}>{p.name}</option>)}
        </select>
      </label>
      <div className="writing-pair">
        <label className="pf-editor-label">首页短名称
          <input className="pf-editor-input" value={item.label} onChange={e => update(index,{ label: e.target.value })} />
        </label>
        <label className="pf-editor-label">主题
          <input className="pf-editor-input" value={item.focus} placeholder="跨品牌询盘" onChange={e => update(index,{ focus: e.target.value })} />
        </label>
      </div>
      {item.lines.map((line, j) => <label className="pf-editor-label" key={j}>
        {j ? "第二行 · 结果或关键问题" : "第一行 · 具体场景"}　{Array.from(line).length} 字
        <input className="pf-editor-input" value={line} placeholder={j ? "两支团队各自跟进" : "一封邮件问两类产品"}
          onChange={e => update(index, { lines: item.lines.map((value, k) => k === j ? e.target.value : value) })} />
      </label>)}
      {(!item.focus.trim() || !item.label.trim() || item.lines.some(line => !line.trim())
        || !projects.some(p => p.slug === item.slug && p.name?.trim())) &&
        <p className="pf-editor-help">请核对项目、短名称、主题和两行简介。</p>}
    </details>)}
  </section>;
}
