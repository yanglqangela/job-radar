import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  EDITOR_PASSWORD,
  hasEditorSession,
  setEditorSession,
} from "../lib/editor";
import {
  assetUrl,
  applyDraft,
  loadPortfolio,
  loadPortfolioDraft,
  savePortfolioDraft,
  type PortfolioDraft,
} from "../lib/portfolio";
import type { PortfolioData, PortfolioDecision, PortfolioProject, PortfolioScreenshot } from "../types.portfolio";
import "../editor-studio.css";

const RADAR_PREFS_KEY = "job-radar-editor-preferences";

type RadarPreferences = {
  keywords: string;
  city: string;
  topN: string;
};

const DEFAULT_RADAR: RadarPreferences = {
  keywords: "AI 应用开发, AI 产品",
  city: "重庆, 杭州",
  topN: "5",
};

function newProject(): PortfolioProject {
  const id = Date.now().toString(36);
  return {
    slug: `new-project-${id}`,
    name: "新项目",
    nameEn: "New project",
    year: String(new Date().getFullYear()),
    pitch: "一句话说明这个项目解决了什么问题。",
    problem: "",
    role: "",
    decisions: [],
    backend: [],
    stack: [],
    highlights: [],
    metrics: [],
    links: [],
    screenshots: [],
  };
}

function cleanProjectLists(draft: PortfolioDraft): PortfolioDraft {
  const clean = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean);
  const notes = (items: PortfolioDecision[]) => items
    .map(({ title, detail }) => ({ title: title.trim(), detail: detail.trim() }))
    .filter(({ title, detail }) => title || detail);
  return {
    ...draft,
    projects: draft.projects?.map((project) => ({
      ...project,
      decisions: notes(project.decisions || []),
      architecture: project.architecture && notes(project.architecture),
      stack: clean(project.stack),
      highlights: clean(project.highlights),
    })),
  };
}

async function fileAsDataUrl(file: File): Promise<string> {
  if (typeof createImageBitmap !== "function" ||
      (file.size < 320 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type))) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error("读取图片失败"));
      reader.readAsDataURL(file);
    });
  }

  const bitmap = await createImageBitmap(file);
  const maxEdge = 2048;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("浏览器不支持图片处理");
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.91);
}

type ProjectNotesProps = {
  kind: "architecture" | "decisions";
  items?: PortfolioDecision[];
  onChange: (items: PortfolioDecision[]) => void;
};

function ProjectNotes({ kind, items = [], onChange }: ProjectNotesProps) {
  const design = kind === "decisions";
  const heading = design ? "业务规则与取舍" : "系统架构";
  const noun = design ? "决策" : "模块";

  function changeItem(index: number, field: keyof PortfolioDecision, value: string) {
    onChange(items.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }

  return (
    <section className="editor-notes" aria-label={heading}>
      <div className="pf-editor-subhead">
        <h4>{heading}</h4>
        <button type="button" className="pf-editor-button pf-editor-button--small"
          onClick={() => onChange([...items, { title: "", detail: "" }])}>添加{noun}</button>
      </div>
      <p className="pf-editor-help">
        {design ? "记录当时遇到的约束、选择这个方案的原因，以及需要承担的代价。" : "按模块介绍各自负责的业务、输入和输出。"}
      </p>
      {items.map((item, index) => (
        <div className="editor-note" key={index} role="group" aria-label={`${noun} ${index + 1}`}>
          <label className="pf-editor-label">{design ? "决策标题" : "模块名称"}
            <input className="pf-editor-input" value={item.title}
              onChange={(event) => changeItem(index, "title", event.target.value)} />
          </label>
          <label className="pf-editor-label">{design ? "决策说明" : "职责说明"}
            <textarea className="pf-editor-input" rows={3} value={item.detail}
              onChange={(event) => changeItem(index, "detail", event.target.value)} />
          </label>
          <button type="button" className="pf-editor-remove"
            onClick={() => onChange(items.filter((_, i) => i !== index))}>移除{noun}</button>
        </div>
      ))}
    </section>
  );
}

export function AdminPage() {
  const [authenticated, setAuthenticated] = useState(hasEditorSession);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [openProject, setOpenProject] = useState<number | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [data, setData] = useState<PortfolioData | null>(null);
  const [draft, setDraft] = useState<PortfolioDraft | null>(null);
  const [radar, setRadar] = useState<RadarPreferences>(() => {
    try {
      return { ...DEFAULT_RADAR, ...JSON.parse(localStorage.getItem(RADAR_PREFS_KEY) || "{}") };
    } catch {
      return DEFAULT_RADAR;
    }
  });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [drag, setDrag] = useState<{ from: number; to: number | null } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  useDocumentTitle("编辑入口 · 求职雷达");

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    loadPortfolio(false).then((portfolio) => {
      if (!active) return;
      setData(portfolio);
      if (!portfolio) {
        setReadFailed(true);
        setDraft(null);
        return;
      }
      const stored = loadPortfolioDraft();
      const merged = applyDraft(portfolio, stored);
      setDraft({ ...stored, identity: merged.identity, hero: merged.hero, projects: merged.projects,
        projectBaseSlugs: portfolio.projects.map((project) => project.slug) });
    });
    return () => {
      active = false;
    };
  }, [authenticated]);

  const current = useMemo(() => {
    if (!data) return null;
    return {
      ...data,
      identity: { ...data.identity, ...(draft?.identity || {}) },
      hero: { ...data.hero, ...(draft?.hero || {}) },
      projects: draft?.projects || data.projects,
    };
  }, [data, draft]);

  function unlock(event: React.FormEvent) {
    event.preventDefault();
    if (password !== EDITOR_PASSWORD) { setPasswordError(true); return; }
    setEditorSession(true);
    setAuthenticated(true);
    setPassword("");
  }

  function updateDraft(next: PortfolioDraft) {
    setDraft((previous) => ({
      ...previous,
      ...next,
      identity: { ...(previous?.identity || {}), ...(next.identity || {}) },
      hero: { ...(previous?.hero || {}), ...(next.hero || {}) },
      projects: next.projects || previous?.projects,
    }));
    setSaved(false);
  }

  function moveProject(from: number, to: number) {
    if (!current || from === to || from < 0 || to < 0 || from >= current.projects.length || to >= current.projects.length) return;
    const projects = [...current.projects];
    const [project] = projects.splice(from, 1);
    projects.splice(to, 0, project);
    updateDraft({ projects });
    setOpenProject((open) => {
      if (open === null) return null;
      if (open === from) return to;
      if (from < open && open <= to) return open - 1;
      if (to <= open && open < from) return open + 1;
      return open;
    });
    setAnnouncement(`${project.name || "未命名项目"}已移至第 ${to + 1} 位`);
  }

  function dropTarget(event: React.PointerEvent<HTMLButtonElement>): number | null {
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-sort-index]");
    return row?.dataset.sortIndex === undefined ? null : Number(row.dataset.sortIndex);
  }

  function updateProject(index: number, patch: Partial<PortfolioProject>) {
    if (!current) return;
    const projects = [...current.projects];
    projects[index] = { ...projects[index], ...patch };
    updateDraft({ projects });
  }

  function updateScreenshot(index: number, screenshotIndex: number, patch: Partial<PortfolioScreenshot>) {
    if (!current) return;
    const screenshots = [...(current.projects[index].screenshots || [])];
    screenshots[screenshotIndex] = { ...screenshots[screenshotIndex], ...patch };
    updateProject(index, { screenshots });
  }

  function addProject() {
    const newIndex = current?.projects.length || 0;
    updateDraft({ projects: [...(current?.projects || []), newProject()] });
    setOpenProject(newIndex);
    requestAnimationFrame(() => document.getElementById(`project-toggle-${newIndex}`)?.focus());
  }

  function removeProject(index: number) {
    if (!current || !window.confirm("确定删除这个项目吗？删除后需要点击保存才会保留。")) return;
    setOpenProject((open) => open === null || open === index ? null : open > index ? open - 1 : open);
    updateDraft({ projects: current.projects.filter((_, itemIndex) => itemIndex !== index) });
  }

  function addScreenshot(index: number) {
    if (!current) return;
    updateProject(index, {
      screenshots: [...(current.projects[index].screenshots || []), { src: "", alt: "", caption: "" }],
    });
  }

  function removeScreenshot(index: number, screenshotIndex: number) {
    if (!current) return;
    updateProject(index, {
      screenshots: (current.projects[index].screenshots || []).filter((_, itemIndex) => itemIndex !== screenshotIndex),
    });
  }

  async function handleImage(index: number, file: File | undefined, screenshotIndex?: number) {
    const project = current?.projects[index];
    if (!file || !project) return;
    try {
      setSaveError("");
      const src = await fileAsDataUrl(file);
      setDraft((previous) => {
        if (!previous?.projects) return previous;
        return {
          ...previous,
          projects: previous.projects.map((item) => {
            if (item.slug !== project.slug) return item;
            if (screenshotIndex === undefined) return { ...item, cover: src };
            const original = project.screenshots[screenshotIndex];
            return {
              ...item,
              screenshots: item.screenshots.map((shot) => shot === original ? { ...shot, src } : shot),
            };
          }),
        };
      });
      setSaved(false);
    } catch {
      setSaveError("无法读取这张图片，请换用 PNG、JPEG 或 WebP 文件。");
    }
  }

  function save() {
    if (!draft) return;
    setSaveError("");
    try {
      savePortfolioDraft(cleanProjectLists(draft));
    } catch {
      setSaved(false);
      setSaveError("浏览器无法保存草稿。可以导出 JSON 保留本次编辑。");
      return;
    }
    try {
      localStorage.setItem(RADAR_PREFS_KEY, JSON.stringify(radar));
    } catch {
      setSaveError("项目草稿已保存，求职雷达偏好未能写入浏览器。");
    }
    setSaved(true);
  }

  function exportDraft() {
    if (!draft) return;
    const blob = new Blob([JSON.stringify({ ...cleanProjectLists(draft), projectBaseSlugs: undefined }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "portfolio-draft.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!authenticated) {
    return (
      <div className="pf pf-editor-auth studio-editor-auth flex min-h-[100dvh] items-center justify-center px-6">
        <img className="studio-editor-scene" src={assetUrl("assets/gallery/atrium.webp")} alt="" />
        <form data-illuminate onSubmit={unlock} className="pf-editor-auth-card w-full max-w-md">
          <span className="editor-lock" aria-hidden="true" />
          <h1 className="pf-page-title mt-3">编辑入口</h1>
          <p className="pf-page-lede mt-4">编辑首页文案、项目和求职雷达偏好，内容保存在当前浏览器。</p>
          <label htmlFor="editor-password" className="pf-editor-label">编辑密码</label>
          <input id="editor-password" className="pf-editor-input" type="password" autoComplete="current-password" required value={password}
            aria-invalid={passwordError} aria-describedby={passwordError ? "editor-password-error" : undefined}
            onChange={(event) => { setPassword(event.target.value); setPasswordError(false); }} autoFocus />
          {passwordError && <p id="editor-password-error" role="alert" className="studio-editor-error">密码有误，请重新输入。</p>}
          <button className="pf-editor-button mt-3" type="submit">进入编辑台</button>
          <Link to="/" className="pf-text-link mt-5 inline-flex text-[13px]">返回首页</Link>
        </form>
      </div>
    );
  }

  if (!current || !draft) {
    return <div className="pf flex min-h-[100dvh] items-center justify-center text-[var(--pf-ink-soft)]">{readFailed ? "暂时无法读取编辑数据，请刷新后重试。" : "正在读取编辑数据"}</div>;
  }

  return (
    <div className="pf studio-editor min-h-[100dvh] overflow-x-clip">
      <SiteHeader identity={current.identity} contact={current.contact} />
      <main className="pf-subpage-main">
        <div className="pf-container pf-page-intro">
          <div>
            <h1 className="pf-page-title">个人编辑台</h1>
            <p className="pf-page-lede">保存后可在当前浏览器预览。发布前，请导出 JSON 并更新站点源码。</p>
          </div>
        </div>
        <section className="pf-editor-grid pf-container">
          <article className="pf-editor-card pf-editor-card--wide">
            <div className="pf-editor-card-head"><div><h2 className="pf-editor-card-title">项目管理 <span>{current.projects.length}</span></h2><p className="pf-editor-help">点开项目编辑详情。拖动左侧手柄或使用上下箭头调整展厅顺序。</p></div><button type="button" className="pf-editor-button" onClick={addProject}>新增项目</button></div>
            <p className="sr-only" aria-live="polite">{announcement}</p>
            <div className="project-sort">
              <ol className="pf-editor-project-list">
                {current.projects.map((project, index) => (
                  <li key={index} data-sort-index={index}
                    className={`pf-editor-project${drag?.to === index && drag.from !== index ? " project-sort-target" : ""}`}>
                    <button type="button" className="project-sort-handle" tabIndex={-1}
                      aria-label={`拖动 ${project.name || "未命名项目"}`}
                      onPointerDown={(event) => {
                        if (!event.isPrimary || event.button !== 0) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setDrag({ from: index, to: index });
                      }}
                      onPointerMove={(event) => {
                        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                        const to = dropTarget(event);
                        setDrag((active) => active && active.to !== to ? { ...active, to } : active);
                      }}
                      onPointerUp={(event) => {
                        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                        const to = dropTarget(event);
                        if (to !== null) moveProject(index, to);
                        setDrag(null);
                      }}
                      onLostPointerCapture={() => setDrag(null)}>
                      <span aria-hidden="true">⠿</span>
                    </button>
                    <h3>
                      <button type="button" id={`project-toggle-${index}`} data-illuminate className="editor-project-toggle project-sort-name"
                        aria-expanded={openProject === index} aria-controls={`project-fields-${index}`}
                        onClick={(event) => {
                          const toggle = event.currentTarget;
                          setOpenProject(openProject === index ? null : index);
                          requestAnimationFrame(() => toggle.scrollIntoView({ block: "nearest" }));
                        }}>
                        {project.cover ? <img src={assetUrl(project.cover)} alt="" loading="lazy" /> : <i className="editor-cover-blank" />}
                        <span>
                          <strong>{project.name || "未命名项目"}</strong>
                          <small>{[project.year, project.category].filter(Boolean).join(" · ")}</small>
                        </span>
                        <b aria-hidden="true">{openProject === index ? "−" : "+"}</b>
                      </button>
                    </h3>
                    <button type="button" disabled={index === 0} onClick={() => moveProject(index, index - 1)}
                      aria-label={`上移 ${project.name || "未命名项目"}`}>↑</button>
                    <button type="button" disabled={index === current.projects.length - 1} onClick={() => moveProject(index, index + 1)}
                      aria-label={`下移 ${project.name || "未命名项目"}`}>↓</button>
                    <div className="editor-row-body" id={`project-fields-${index}`} hidden={openProject !== index}>
                      {openProject === index && (
                        <div className="editor-project-fields">
                          <div className="pf-editor-project-grid">
                            <div>
                              <label className="pf-editor-label" htmlFor={`project-${index}-name`}>项目名称</label>
                              <input id={`project-${index}-name`} className="pf-editor-input" value={project.name} onChange={(event) => updateProject(index, { name: event.target.value })} />
                              <label className="pf-editor-label">
                                展厅分类
                                <input className="pf-editor-input" value={project.category || ""} onChange={(event) => updateProject(index, { category: event.target.value })} />
                              </label>
                              <label className="pf-editor-label" htmlFor={`project-${index}-nameEn`}>英文名</label>
                              <input id={`project-${index}-nameEn`} className="pf-editor-input" value={project.nameEn || ""} onChange={(event) => updateProject(index, { nameEn: event.target.value })} />
                              <label className="pf-editor-label" htmlFor={`project-${index}-slug`}>项目网址标识（slug）</label>
                              <input id={`project-${index}-slug`} className="pf-editor-input" value={project.slug} onChange={(event) => updateProject(index, { slug: event.target.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
                              <div className="pf-editor-inline-fields">
                                <div>
                                  <label className="pf-editor-label" htmlFor={`project-${index}-year`}>年份</label>
                                  <input id={`project-${index}-year`} className="pf-editor-input" value={project.year || ""} onChange={(event) => updateProject(index, { year: event.target.value })} />
                                </div>
                                <div>
                                  <label className="pf-editor-label" htmlFor={`project-${index}-stack`}>
                                    技术栈（每行一个）
                                  </label>
                                  <textarea
                                    id={`project-${index}-stack`}
                                    className="pf-editor-input pf-editor-textarea pf-editor-textarea--tiny"
                                    value={project.stack.join("\n")}
                                    onChange={(event) => updateProject(index, { stack: event.target.value.split("\n") })}
                                  />
                                </div>
                              </div>
                            </div>
                            <div>
                              <label className="pf-editor-label" htmlFor={`project-${index}-pitch`}>项目简介</label>
                              <textarea id={`project-${index}-pitch`} className="pf-editor-input pf-editor-textarea pf-editor-textarea--short" value={project.pitch} onChange={(event) => updateProject(index, { pitch: event.target.value })} />
                              <label className="pf-editor-label" htmlFor={`project-${index}-implementation`}>核心设计标题（用于项目详情与目录）</label>
                              <textarea id={`project-${index}-implementation`} className="pf-editor-input pf-editor-textarea pf-editor-textarea--short" value={project.implementation || ""} onChange={(event) => updateProject(index, { implementation: event.target.value })} />
                              <label className="pf-editor-label" htmlFor={`project-${index}-problem`}>业务问题</label>
                              <textarea id={`project-${index}-problem`} className="pf-editor-input pf-editor-textarea pf-editor-textarea--short" value={project.problem || ""} onChange={(event) => updateProject(index, { problem: event.target.value })} />
                              <label className="pf-editor-label" htmlFor={`project-${index}-role`}>我的角色</label>
                              <textarea id={`project-${index}-role`} className="pf-editor-input pf-editor-textarea pf-editor-textarea--short" value={project.role || ""} onChange={(event) => updateProject(index, { role: event.target.value })} />
                              <label className="pf-editor-label" htmlFor={`project-${index}-highlights`}>
                                验证与边界（每行一条）
                              </label>
                              <textarea
                                id={`project-${index}-highlights`}
                                className="pf-editor-input pf-editor-textarea pf-editor-textarea--short"
                                value={project.highlights.join("\n")}
                                onChange={(event) => updateProject(index, { highlights: event.target.value.split("\n") })}
                              />
                            </div>
                          </div>
                          <ProjectNotes kind="architecture" items={project.architecture}
                            onChange={(architecture) => updateProject(index, { architecture })} />
                          <ProjectNotes kind="decisions" items={project.decisions}
                            onChange={(decisions) => updateProject(index, { decisions })} />
                          <div className="pf-editor-image-row">
                            <div className="pf-editor-image-preview">
                              {project.cover ? <img src={assetUrl(project.cover)} alt="项目封面预览" /> : <span>暂无封面</span>}
                            </div>
                            <div className="pf-editor-image-controls">
                              <label className="pf-editor-label" htmlFor={`project-${index}-cover`}>封面图片 URL 或本地路径</label>
                              <input id={`project-${index}-cover`} className="pf-editor-input" value={project.cover || ""}
                                onChange={(event) => updateProject(index, { cover: event.target.value })}
                                placeholder="assets/projects/example/cover.jpg" />
                              <label className="pf-editor-file">
                                选择封面文件
                                <input type="file" accept="image/*" onChange={(event) => void handleImage(index, event.target.files?.[0])} />
                              </label>
                            </div>
                          </div>
                          <div className="pf-editor-screenshots">
                            <div className="pf-editor-subhead">
                              <div>
                                <h4>项目详情图片</h4>
                              </div>
                              <button type="button" className="pf-editor-button pf-editor-button--small" onClick={() => addScreenshot(index)}>添加图片</button>
                            </div>
                            {project.screenshots.map((screenshot, screenshotIndex) => (
                              <div className="pf-editor-screenshot" key={screenshotIndex}>
                                <div className="pf-editor-screenshot-preview">
                                  {screenshot.src ? <img src={assetUrl(screenshot.src)} alt={screenshot.alt || "详情图预览"} /> : <span>空</span>}
                                </div>
                                <div className="pf-editor-screenshot-fields">
                                  <input className="pf-editor-input" value={screenshot.src}
                                    onChange={(event) => updateScreenshot(index, screenshotIndex, { src: event.target.value })}
                                    aria-label="图片 URL 或相对路径" placeholder="图片 URL 或相对路径" />
                                  <input className="pf-editor-input" value={screenshot.alt || ""}
                                    onChange={(event) => updateScreenshot(index, screenshotIndex, { alt: event.target.value })}
                                    aria-label="图片说明" placeholder="图片说明" />
                                  <input className="pf-editor-input" value={screenshot.caption || ""}
                                    onChange={(event) => updateScreenshot(index, screenshotIndex, { caption: event.target.value })}
                                    aria-label="图注" placeholder="图注" />
                                  <div className="pf-editor-screenshot-actions">
                                    <label className="pf-editor-file">
                                      选择文件
                                      <input type="file" accept="image/*" onChange={(event) => void handleImage(index, event.target.files?.[0], screenshotIndex)} />
                                    </label>
                                    <button type="button" className="pf-editor-remove" onClick={() => removeScreenshot(index, screenshotIndex)}>移除图片</button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                          <button type="button" className="pf-editor-remove" onClick={() => removeProject(index)}>删除项目</button>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </article>
          <article className="pf-editor-card" data-illuminate>
            <div className="pf-editor-card-head"><div><h2 className="pf-editor-card-title">首页首屏</h2></div></div>
            <label className="pf-editor-label" htmlFor="editor-headline">姓名下方的方向</label>
            <input id="editor-headline" className="pf-editor-input" value={current.identity.headline || ""} onChange={(event) => updateDraft({ identity: { headline: event.target.value } })} />
            <label className="pf-editor-label" htmlFor="editor-availability">可用状态</label>
            <input id="editor-availability" className="pf-editor-input" value={current.identity.availability || ""} onChange={(event) => updateDraft({ identity: { availability: event.target.value } })} />
            <label className="pf-editor-label" htmlFor="editor-title">首屏标题</label>
            <textarea id="editor-title" className="pf-editor-input pf-editor-textarea pf-editor-textarea--short" value={current.hero.title || ""} onChange={(event) => updateDraft({ hero: { title: event.target.value } })} />
            <label className="pf-editor-label" htmlFor="editor-paragraphs">个人介绍（每行一段，首段显示在首页，全文显示在经历与技能页）</label>
            <textarea id="editor-paragraphs" className="pf-editor-input pf-editor-textarea" value={(current.hero.paragraphs || []).join("\n")} onChange={(event) => updateDraft({ hero: { paragraphs: event.target.value.split("\n") } })} />
          </article>

          <article className="pf-editor-card" data-illuminate>
            <div className="pf-editor-card-head"><div><h2 className="pf-editor-card-title">求职雷达偏好</h2></div><Link to="/unlock" className="pf-text-link text-[13px]">打开工作台</Link></div>
            <label className="pf-editor-label" htmlFor="editor-keywords">岗位关键词</label>
            <input id="editor-keywords" className="pf-editor-input" value={radar.keywords} onChange={(event) => { setRadar({ ...radar, keywords: event.target.value }); setSaved(false); }} />
            <label className="pf-editor-label" htmlFor="editor-city">城市</label>
            <input id="editor-city" className="pf-editor-input" value={radar.city} onChange={(event) => { setRadar({ ...radar, city: event.target.value }); setSaved(false); }} />
            <label className="pf-editor-label" htmlFor="editor-topN">每日岗位上限</label>
            <input id="editor-topN" className="pf-editor-input" inputMode="numeric" value={radar.topN} onChange={(event) => { setRadar({ ...radar, topN: event.target.value }); setSaved(false); }} />
          </article>
        </section>
        <div className="pf-container editor-save">
          <div className="pf-editor-actions">
            <button type="button" className="pf-editor-button" onClick={save}>保存到本机</button>
            <button type="button" className="pf-editor-button pf-editor-button--ghost" onClick={exportDraft}>导出 JSON</button>
            {saved && <span className="pf-editor-state" role="status">已保存</span>}
          </div>
          {saveError && <p className="studio-editor-error" role="alert">{saveError}</p>}
        </div>
      </main>
    </div>
  );
}
