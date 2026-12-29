import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { ContactFooter } from "../components/portfolio/ContactFooter";
import { SectionShell } from "../components/portfolio/SectionShell";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { SkillsSection } from "../components/portfolio/SkillsSection";
import { TimelineSection } from "../components/portfolio/TimelineSection";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { loadPortfolio } from "../lib/portfolio";
import { workspaceHref } from "../lib/agent";
import type { PortfolioData } from "../types.portfolio";
import "../about-paper.css";

function jumpTo(id: string) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export function AboutPage() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  useDocumentTitle(data ? `经历与技能 · ${data.identity.name}` : "经历与技能");

  useEffect(() => {
    let active = true;
    window.scrollTo(0, 0);
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return (
      <div className="paper-site about-paper min-h-[100dvh] flex flex-col items-center justify-center gap-4">
        <p role="status">{loading ? "正在读取经历" : "暂时无法读取经历资料"}</p>
        {!loading && <Link to="/">返回首页</Link>}
      </div>
    );
  }

  const work = data.timeline.items.filter(item => item.kind === "work");
  const studies = data.timeline.items.filter(item => item.kind === "education");
  const educationNotes = studies.flatMap(item => item.bullets).join("\n").replaceAll("大学英语六级", "CET-6");
  const education = {
    ...data.timeline, title: "教育经历", items: studies,
    compactItems: data.timeline.compactItems.filter(award => !educationNotes.includes(award.title)),
  };
  const hasOverseasCase = data.projects.some(project => project.slug === "dosh-global");
  const chapters = [
    ...(work.length ? [["work", "工作经历"]] : []),
    ...(studies.length || education.compactItems.length ? [["experience", "教育经历"]] : []),
    ["skills", "专业技能"], ["contact", "求职与作品"],
  ];

  return (
    <div className="paper-site profile-studio about-paper">
      <SiteHeader identity={data.identity} contact={data.contact} />
      <main>
        <header className="about-intro">
          <div>
            <h1>经历与技能</h1>
            <p>{data.hero.paragraphs[0] || data.identity.headline}</p>
          </div>
          <div className="about-actions">
            <Link to="/resume">查看简历 <ArrowUpRight size={16} aria-hidden="true" /></Link>
            <Link to="/projects">全部项目 <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </header>
        {data.hero.paragraphs.length > 1 && <div className="about-reflection">
          {data.hero.paragraphs.slice(1).filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
        </div>}
        <nav aria-label="个人资料章节" className="about-chapters">
          {chapters.map(([id, label]) =>
            <button type="button" key={id} onClick={() => jumpTo(id)}>{label}</button>)}
        </nav>
        {!!work.length && <SectionShell id="work" title="工作经历">
          <ol className="about-work">
            {work.map(item => (
              <li key={`${item.org}-${item.period}-${item.role}`}>
                <div className="about-work-head">
                  <h3>{item.org}</h3>
                  {item.period && <span>{item.period}</span>}
                </div>
                <p className="pf-entry-role">{[item.role, item.location].filter(Boolean).join(" · ")}</p>
                {!!item.bullets.length && <ul className="pf-bullets">
                  {item.bullets.map(line => <li key={line}>
                    {line.split(/(\d+(?:\.\d+)?%)/).map((part, i) =>
                      i % 2 ? <strong key={i}>{part}</strong> : part)}
                  </li>)}
                </ul>}
                {hasOverseasCase && item.org.includes("水华未来") &&
                  <Link className="about-case" to="/project/dosh-global">
                    DO&amp;SH 海外站 · 询盘分配 <ArrowRight size={16} aria-hidden="true" />
                  </Link>}
              </li>
            ))}
          </ol>
        </SectionShell>}
        {(!!studies.length || !!education.compactItems.length) &&
          <TimelineSection data={{ ...data, timeline: education }} />}
        <SkillsSection data={data} />
        <ContactFooter data={data} />
      </main>
      <footer className="profile-tools">
        <details>
          <summary>站点管理</summary>
          <nav aria-label="站点管理">
            <Link to="/edit">编辑入口</Link>
            <a href={workspaceHref()}>{data.workspace?.label || "求职工作台"}</a>
            <span>{data.workspace?.hint || "私密 · 需要密码"}</span>
          </nav>
        </details>
      </footer>
    </div>
  );
}
