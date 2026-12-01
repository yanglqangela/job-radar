import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ProjectDiagram } from "../components/portfolio/ProjectDiagram";
import { ProjectGallery } from "../components/portfolio/ProjectGallery";
import { ScrollProgress } from "../components/portfolio/ScrollProgress";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { assetUrl, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData, PortfolioDecision } from "../types.portfolio";
import "../case-study.css";

function CaseNotes({ notes }: { notes: PortfolioDecision[] }) {
  return (
    <dl className="case-notes">
      {notes.map((note, index) => (
        <div key={index} data-illuminate>
          <dt>{note.title}</dt>
          <dd>{note.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function visitSection(id: string) {
  const section = document.getElementById(`case-${id}`);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export function ProjectPage() {
  const { slug } = useParams();
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);
  const projects = data?.projects || [];
  const index = projects.findIndex((project) => project.slug === slug);
  const project = projects[index];
  useDocumentTitle(project && data ? `${project.name} · ${data.identity.name}` : "项目案例");

  if (loading || !project || !data) {
    return <main className="case-state">
      {loading ? <p role="status">正在读取案例…</p> : <>
        <h1>没有找到这个案例</h1>
        <Link to="/projects">返回项目展厅 →</Link>
      </>}
    </main>;
  }

  const screenshots = project.screenshots.filter((shot) => shot.src.trim());
  const sections = [
    { id: "gallery", title: "界面实录", body: screenshots.length ? <ProjectGallery key={project.slug} name={project.name} shots={screenshots} /> : null },
    { id: "background", title: "项目背景", body: project.problem && <p className="case-problem">{project.problem}</p> },
    { id: "architecture", title: "系统架构", body: !!project.architecture?.length && <CaseNotes notes={project.architecture} /> },
    { id: "decisions", title: "关键决策", body: !!project.decisions.length && <CaseNotes notes={project.decisions} /> },
    { id: "backend", title: "后台能力", body: !!project.backend?.length && <CaseNotes notes={project.backend} /> },
    { id: "outcomes", title: "项目成果", body: !!project.highlights.length && <ul className="case-results">{project.highlights.map((text, i) => <li key={i}>{text}</li>)}</ul> },
  ].filter((section) => section.body);
  const next = projects[(index + 1) % projects.length];
  const prev = projects[(index - 1 + projects.length) % projects.length];
  const hasDiagram = ["lq-agent", "job-radar", "kb-agent", "dosh-global", "cpi"].includes(project.slug);
  return (
    <div className="case-page">
      <ScrollProgress />
      <SiteHeader identity={data.identity} workspace={data.workspace} />
      <main>
        <div className="case-hero">
          <img className="case-atmosphere" src={assetUrl("assets/orbital-gallery.webp")} alt="" aria-hidden="true" />
          <div className="case-width">
            <nav className="case-crumb" aria-label="面包屑"><Link to="/projects">← 项目展厅</Link><span>{index + 1} / {projects.length}</span></nav>
            <div className="case-hero-grid">
              <div className="case-intro">
                {(project.category || project.year) && <p className="case-class">{[project.category, project.year].filter(Boolean).join("　/　")}</p>}
                <h1>{project.name}</h1>
                {project.nameEn && project.nameEn !== project.name && <p className="case-alias" lang="en">{project.nameEn}</p>}
                <p className="case-pitch">{project.pitch}</p>
                {!!project.links.length && <div className="case-links">
                  {project.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} <span aria-hidden="true">↗</span></a>)}
                </div>}
              </div>
              {(project.cover || hasDiagram) && <div className="case-vitrine">
                <div className="case-display" data-illuminate data-tilt>
                  {project.cover ? <img src={assetUrl(project.cover)} alt={`${project.name}项目封面`} loading="eager" />
                    : <ProjectDiagram slug={project.slug} caption={false} />}
                </div>
                {screenshots[0] && <button type="button" className="case-sample" onClick={() => visitSection("gallery")}>
                  <img src={assetUrl(screenshots[0].src)} alt="" />
                  <span>查看界面实录 <i aria-hidden="true">↘</i></span>
                </button>}
              </div>}
            </div>
            {!!project.metrics.length && <dl className="case-metrics">{project.metrics.map((metric, i) =>
              <div key={i}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl>}
          </div>
        </div>
        <div className="case-width case-reading">
          <aside className="case-index">
            {sections.length > 1 && <nav aria-label="案例目录"><h2>案例目录</h2>
              {sections.map((section) => <button key={section.id} type="button" onClick={() => visitSection(section.id)}>{section.title} <span aria-hidden="true">↘</span></button>)}
            </nav>}
            {project.role && <div><h2>我的角色</h2><p>{project.role}</p></div>}
            {!!project.stack.length && <div><h2>技术栈</h2><ul>{project.stack.map((tag) => <li key={tag}>{tag}</li>)}</ul></div>}
          </aside>
          <div className="case-sections">
            {sections.map((section) => <section id={`case-${section.id}`} tabIndex={-1} key={section.id} aria-labelledby={`title-${section.id}`}>
              <h2 id={`title-${section.id}`}>{section.title}</h2>{section.body}
            </section>)}
          </div>
        </div>
        {projects.length > 1 && <nav className="case-adjacent case-width" aria-label="相邻案例">
          <Link to={`/project/${prev.slug}`}><small>← 上一个项目</small><strong>{prev.name}</strong></Link>
          <Link to={`/project/${next.slug}`} data-illuminate><small>下一个项目 →</small><strong>{next.name}</strong><p>{next.pitch}</p></Link>
        </nav>}
      </main>
      <footer className="case-footer case-width">
        <div><strong>{data.identity.name}</strong><p>{data.identity.availability || data.identity.headline}</p></div>
        <nav aria-label="联系与返回">
          {data.contact.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
          <Link to="/">回到作品集 ↑</Link>
        </nav>
      </footer>
    </div>
  );
}
