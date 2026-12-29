import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Github, GraduationCap, Link2, Mail, MapPin } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { ResumeContributions } from "../components/portfolio/Contributions";
import { contributions } from "../lib/contributions";
import { emailHref, loadPortfolio } from "../lib/portfolio";
import { resumeModel, resumePath, selectedDirection, type ResumeModel } from "../lib/resume";
import type { PortfolioData, TimelineItem } from "../types.portfolio";
import "../resume-print.css";

import { copyText } from "../lib/util";

function Numbers({ text }: { text: string }) {
  return <>{text.split(/(\d+(?:\.\d+)?%)/).map((part, i) => i % 2 ? <b key={i}>{part}</b> : part)}</>;
}

function Section({ title, children, more }: { title: string; children: ReactNode; more?: ReactNode }) {
  return <section className="cv-section">
    <div className="cv-label"><h2>{title}</h2>{more}</div>
    <div className="cv-body">{children}</div>
  </section>;
}

function Experience({ items }: { items: TimelineItem[] }) {
  return items.map(({ org, period, location, role, kind, bullets }) =>
    <article className={kind === "work" ? "cv-work" : "cv-study"} key={org + period + role}>
      <div className="cv-row">
        <h3>{org}</h3>
        {role && <span className="cv-role">{role}</span>}
        <span className="cv-period">{location && <span>{location}</span>}{period}</span>
      </div>
      {kind === "education" ? <p>{bullets.join(" ")}</p> : <>
        {bullets[0] && <p className="cv-result"><Numbers text={bullets[0]} /></p>}
        <ul>{bullets.slice(1).map(bullet => <li key={bullet}><Numbers text={bullet} /></li>)}</ul>
      </>}
    </article>);
}

function ResumeSheet({ model }: { model: ResumeModel }) {
  const { name, nameEn, degree, headline, location, github, email, work, projects, education, certificates } = model;
  const mail = emailHref(email);
  const tech = model.direction === "engineering";
  return <main className="cv-sheet">
    <header>
      <div>
        <div className="cv-name"><h1>{name}</h1>{nameEn && <span lang="en">{nameEn}</span>}</div>
        <p className="cv-target">{headline}</p>
        {degree && <p className="cv-degree"><GraduationCap size={18} aria-hidden="true" />{degree}</p>}
      </div>
      <address>
        {location && <span><MapPin size={16} aria-hidden="true" />{location}</span>}
        {mail && <a href={mail}><Mail size={16} aria-hidden="true" />{email}</a>}
        {github && <a href={github} target="_blank" rel="noreferrer"><Github size={16} aria-hidden="true" />
          <span><span className="cv-domain">github.com/</span>{github.replace(/^https:\/\/github.com\//, "")}</span>
          <ArrowUpRight className="cv-external" size={14} aria-hidden="true" /></a>}
      </address>
      {!!model.skills?.length && <ul className="cv-skills" aria-label="专业技能">
        {model.skills.map(skill => <li key={skill}>{skill}</li>)}
      </ul>}
    </header>
    {!!work.length && <Section title="工作经历"><Experience items={work} /></Section>}
    {!!projects.length && <Section title="代表项目" more={<Link to={tech ? "/projects?focus=tech" : "/projects"}>
      全部项目 <ArrowUpRight size={15} aria-hidden="true" /></Link>}>
      {projects.map(project => {
        const route = "/project/" + encodeURIComponent(project.slug) + (tech ? "?focus=tech" : "");
        return <article key={project.slug} className="cv-project">
          <div className="cv-row">
            <h3>
              <Link className="cv-screen-link" to={route} state={{ fromResume: true }}>
                {project.name}<ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </h3>
            {tech && <span className="cv-tech">{project.stack.join(" · ")}</span>}
          </div>
          <p className="cv-scope">{project.pitch}</p>
          {project.points.length > 0 && <ul>
            {project.points.map(({ title, detail }) => <li key={title}><strong>{title}</strong>{detail}</li>)}
          </ul>}
          {project.fallback && <p>{project.fallback}</p>}
        </article>;
      })}
    </Section>}
    <Section title="开源贡献" more={<Link to={tech ? "/opensource?focus=tech" : "/opensource"}>
      {contributions.length} 个已合并 PR <ArrowUpRight size={15} aria-hidden="true" /></Link>}>
      <ResumeContributions tech={tech} />
    </Section>
    {(education.length > 0 || certificates.length > 0) && <Section title="教育背景">
      <Experience items={education} />
      {!!certificates.length && <p className="cv-cert">职业资格　{certificates.map(item => item.title).join("、")}</p>}
    </Section>}
  </main>;
}

const positions = new Map<string, number>();
export function ResumePage() {
  const [data, setData] = useState<PortfolioData | null>();
  const [params] = useSearchParams();
  const { key } = useLocation();
  const direction = selectedDirection(params);
  const model = data && resumeModel(data, direction);
  const [message, setMessage] = useState("");
  useEffect(() => { setMessage(""); }, [direction]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 2300);
    return () => window.clearTimeout(timer);
  }, [message]);
  async function copyResume() {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = resumePath(direction);
    try {
      await copyText(url.href);
      setMessage("已复制链接");
    } catch {
      setMessage("请复制地址栏");
    }
  }
  useDocumentTitle(model ? `${model.name} · ${model.headline} · 个人简历` : "个人简历");

  useEffect(() => {
    let active = true;
    // No editor drafts in public pages, downloaded files or printouts.
    loadPortfolio(false).then(result => { if (active) setData(result); });
    return () => { active = false; };
  }, []);
  useLayoutEffect(() => {
    if (!data) return;
    window.scrollTo({ top: positions.get(key) || 0, behavior: "instant" });
    return () => {
      positions.set(key, window.scrollY);
      if (positions.size > 16) positions.delete(positions.keys().next().value!);
    };
  }, [data, key]);

  return <div className="resume-page" data-direction={direction}>
    <div className="cv-toolbar">
      <nav aria-label="简历操作">
        <Link to="/" className="cv-back"><ArrowLeft size={17} aria-hidden="true" />返回作品集</Link>
        <div className="cv-directions" role="group" aria-label="按求职方向查看简历">
          {(["product", "engineering"] as const).map(mode =>
            <Link key={mode} to={resumePath(mode)} replace aria-current={direction === mode ? "page" : undefined}>
              {mode === "product" ? "产品简历" : "技术简历"}
            </Link>)}
        </div>
        {model && <div className="cv-actions">
          <button type="button" className="cv-copy" onClick={copyResume} aria-live="polite">
            <Link2 size={17} aria-hidden="true" />{message || "复制简历链接"}
          </button>
        </div>}
      </nav>
    </div>
    {model ? <ResumeSheet model={model} /> :
      <main className="cv-sheet" role="status">
        {data === undefined ? "正在读取简历…" : "暂时无法读取简历，请稍后刷新。"}
      </main>}
  </div>;
}
