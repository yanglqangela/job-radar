import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CirclePause, X } from "lucide-react";
import { assetUrl } from "../../lib/portfolio";
import { skillSource, type ProjectSkill } from "../../lib/skillGallery";
import { useSwipe } from "../../hooks/useSwipe";

// CSS pixels in the 390 × 844 public mobile walkthrough. Red marks stay bound
// to the complete viewport, including on a narrow phone and when zoomed.
const screens = [
  { name: "打开项目目录", text: "在项目展厅顶部点「项目目录」，展开全部项目。", area: [126, 68, 104, 53] },
  { name: "选择职航", text: "在目录里点「职航」这一行，进入项目详情。", area: [11, 346, 368, 135] },
  { name: "核对项目详情", text: "核对标题「职航」和副标题「求职雷达与投递助手」。", area: [12, 123, 193, 94] },
];

function ReportExample() {
  const [step, setStep] = useState(0);
  const [zoom, setZoom] = useState(false);
  const swipe = useSwipe(d => setStep(i => Math.max(0, Math.min(screens.length - 1, i + d))), !zoom);
  const { name, text, area: [x, y, w, h] } = screens[step];
  return <div className="report-example" data-zoom={zoom}>
    <div className="report-page" {...swipe}>
      <button className="report-screen" type="button" aria-pressed={zoom}
        aria-label={zoom ? "还原截图" : "放大截图"} onClick={() => setZoom(!zoom)}>
        <img width="390" height="844" draggable={false}
          src={assetUrl("assets/skills/visit-" + (step + 1) + ".webp")} alt={name + "时的完整手机界面"} />
        <span aria-hidden="true" data-result={step === screens.length - 1} style={{
          left: x / 390 * 100 + "%", top: y / 844 * 100 + "%",
          width: w / 390 * 100 + "%", height: h / 844 * 100 + "%",
        }} />
      </button>
      {zoom && <button type="button" className="report-shrink" onClick={() => setZoom(false)}>还原截图</button>}
    </div>
    <div className="report-notes">
      <div aria-live="polite">
        <small>手机网页 · {step + 1} / {screens.length}</small>
        <h3>{name}</h3>
        <p>{text}</p>
      </div>
      <div className="report-controls">
        <button type="button" disabled={!step} aria-label="上一步" onClick={() => setStep(step - 1)}>
          <ArrowLeft size={17} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setStep((step + 1) % screens.length)}>
          {step === screens.length - 1 ? "从头看" : "下一步"} <ArrowRight size={16} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setZoom(!zoom)}>{zoom ? "还原" : "放大"}</button>
      </div>
      <p className="report-key">实线标出点击入口，虚线标出验收结果。</p>
    </div>
  </div>;
}

const stages = [
  { label: "开工前", question: "这次改动从哪里开始？",
    lines: ["确认是项目指定的仓库，核对目标分支与当前版本。", "保留工作区已有改动，只处理这次的手机导航。"],
    outcome: "交接记录里写清基线版本、分支和改动范围。" },
  { label: "提交前", question: "改了导航，要重测哪些路径？",
    lines: ["手机上打开菜单，点新入口后再返回首页。", "用键盘展开菜单、按 Esc 收起，核对焦点是否回到按钮。"],
    outcome: "把已验证的路径、未测设备和留给 CI 的检查分开记录。" },
  { label: "合入后", question: "合入了就可以发布吗？",
    lines: ["回查合入记录与目标分支，确认远端实际包含这次改动。", "单独核对发布范围与授权，保留验收结果和回退信息。"],
    outcome: "项目合入和线上发布分开记录。没有发布授权就停在这里。" },
];

function CollaborationExample() {
  const [index, setIndex] = useState(0);
  const part = stages[index];
  return <div className="handoff-example">
    <p>以「给手机导航增加一个入口」为例，看看各阶段要留下哪些记录。</p>
    <div className="handoff-stages" role="group" aria-label="选择开发阶段">
      {stages.map((stage, i) => <button key={stage.label} type="button"
        aria-pressed={i === index} onClick={() => setIndex(i)}>{stage.label}</button>)}
    </div>
    <div className="handoff-detail" aria-live="polite">
      <h3>{part.question}</h3>
      <ol>{part.lines.map(line => <li key={line}>{line}</li>)}</ol>
      <p>{part.outcome}</p>
    </div>
  </div>;
}

const checks = [
  ["提交版本与已验版本一致", "有新提交。先按最新版本重验。"],
  ["最新流水线已通过", "等待最新版本的流水线通过。"],
  ["评审已通过，讨论已解决", "先处理未完成的评审或讨论。"],
  ["已明确授权此 MR 自动合并", "提审和自动合并需要分别授权。"],
];

function MergeExample() {
  const [values, setValues] = useState([true, true, true, false]);
  const block = values.indexOf(false);
  return <div className="merge-example">
    <p>模拟一次 GitLab 合并请求（MR）。切换下方条件，查看下一步。</p>
    <fieldset>
      <legend className="sr-only">模拟合并条件</legend>
      {checks.map(([label], i) => <label key={label}>
        <input type="checkbox" checked={values[i]}
          onChange={() => setValues(previous => previous.map((v, k) => k === i ? !v : v))} />
        <span>{label}</span>
      </label>)}
    </fieldset>
    <div className="merge-result" data-pass={block < 0} role="status">
      {block < 0 ? <Check size={21} aria-hidden="true" /> : <CirclePause size={21} aria-hidden="true" />}
      <div><strong>{block < 0 ? "示例检查通过" : "暂缓自动合并"}</strong>
        <p>{block < 0 ? "还要核对项目合并规则。开启后，需另行确认最终合入结果。" : checks[block][1]}</p>
      </div>
    </div>
    <small>只演示部分条件。此页面不连接 GitLab，也不会合并代码。</small>
  </div>;
}

export function SkillExample({ skill, onClose }: { skill: ProjectSkill; onClose: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = modal.current!;
    panel.showModal();
    return () => { panel.close(); };
  }, []);
  return (
    <dialog className="skill-example" aria-labelledby="example-title" ref={modal}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="example-content">
        <header>
          <div>
            <small>{skill.model === "camera" ? "作品集实测" : "原项目专用 · 模拟示例"}</small>
            <h2 id="example-title">{skill.title}</h2>
          </div>
          <button type="button" aria-label="关闭示例" onClick={onClose}><X size={21} aria-hidden="true" /></button>
        </header>
        {skill.model === "camera" ? <ReportExample /> :
          skill.model === "branch" ? <CollaborationExample /> : <MergeExample />}
        <footer>
          <a href={skillSource(skill)} target="_blank" rel="noreferrer">查看 GitHub 原文 <ArrowUpRight size={15} aria-hidden="true" /></a>
          <button type="button" onClick={onClose}>返回展厅</button>
        </footer>
      </div>
    </dialog>
  );
}
