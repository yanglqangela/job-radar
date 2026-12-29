import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Printer } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { emailHref, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData, TimelineItem } from "../types.portfolio";
import "../resume-print.css";

function Experience({ items, title }: { items: TimelineItem[]; title: string }) {
  if (!items.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      {items.map(({ org, period, role, kind, bullets }) => (
        <article key={`${org}-${period}-${role}`}>
          <div className="cv-row">
            <h3>{org}{role && <span>{role}</span>}</h3>
            {period && <span className="cv-date">{period}</span>}
          </div>
          {kind === "education" ? <p>{bullets.join(" ")}</p> : (
            <ul>{bullets.map(bullet => <li key={bullet}>{bullet}</li>)}</ul>
          )}
        </article>
      ))}
    </section>
  );
}

// Chromium can drop fragment-only links in a printed PDF. Give each case a public document URL.
function printedCaseUrl(slug: string) {
  const base = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? location.href;
  const url = new URL(base);
  url.search = new URLSearchParams({ work: slug }).toString();
  url.hash = "/project/" + encodeURIComponent(slug);
  return url.href;
}

function ResumeSheet({ data }: { data: PortfolioData }) {
  const { identity, contact, timeline, projects } = data;
  const github = contact.links.find(link => /^https:\/\/github\.com\//i.test(link.url));
  const mail = emailHref(contact.email);
  const education = timeline.items.filter(item => item.kind === "education");
  const work = timeline.items.filter(item => item.kind === "work");
  const degree = data.hero.paragraphs.find(line => /在读|届/.test(line) && line.length < 45);
  const selected = (data.hero.featured ?? []).flatMap(({ slug }) => projects.filter(p => p.slug === slug)).slice(0, 2);
  const certificates = timeline.compactItems.filter(item => item.kind === "certificate" &&
    !education.some(entry => entry.bullets.some(line => line.replace("大学英语六级", "CET-6").includes(item.title))));

  return (
    <main className="cv-sheet">
      <header>
        <div>
          <h1>{identity.name}</h1>
          {identity.headline && <p className="cv-target">{identity.headline}</p>}
          {degree && <p>{degree}</p>}
        </div>
        <address>
          {identity.location && <span>{identity.location}</span>}
          {mail && <a href={mail}>{contact.email}</a>}
          {github && <a href={github.url}>{github.url.replace(/^https:\/\//, "")}</a>}
        </address>
      </header>

      <Experience items={work} title="工作经历" />
      {selected.length > 0 && (
        <section>
          <h2>代表项目</h2>
          {selected.map(project => (
            <article key={project.slug}>
              <h3>
                <Link className="cv-screen-link" to={`/project/${project.slug}`}>
                  {project.name} <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
                <a className="cv-print-link" href={printedCaseUrl(project.slug)}>{project.name}</a>
              </h3>
              <p>{project.pitch}</p>
              {(project.role || project.contribution) && <p>{project.role || project.contribution}</p>}
              {project.stack.length > 0 && <p className="cv-tech">{project.stack.slice(0, 6).join(" · ")}</p>}
            </article>
          ))}
        </section>
      )}
      <Experience items={education} title="教育背景" />
      {!!certificates.length && <p className="cv-cert">职业资格 · {certificates.map(item => item.title).join("、")}</p>}
    </main>
  );
}

export function ResumePage() {
  const [data, setData] = useState<PortfolioData | null>();
  useDocumentTitle(data ? `${data.identity.name} · 个人简历` : "个人简历");

  useEffect(() => {
    let active = true;
    window.scrollTo(0, 0);
    // Only published content belongs in a shareable printout, even on the editor's computer.
    loadPortfolio(false).then(result => { if (active) setData(result); });
    return () => { active = false; };
  }, []);

  return (
    <div className="resume-page">
      <nav aria-label="简历操作">
        <Link to="/"><ArrowLeft size={16} aria-hidden="true" /> 返回作品集</Link>
        {data && <button type="button" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> 打印 / 另存为 PDF
        </button>}
      </nav>
      {data ? <ResumeSheet data={data} /> : (
        <main className="cv-sheet" role="status">
          {data === undefined ? "正在读取简历…" : "暂时无法读取简历，请稍后刷新。"}
        </main>
      )}
    </div>
  );
}
