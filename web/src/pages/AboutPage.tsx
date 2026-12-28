import { type CSSProperties, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BriefcaseBusiness, CodeXml, MapPin, Send } from "lucide-react";
import { ContactFooter } from "../components/portfolio/ContactFooter";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { SkillsSection } from "../components/portfolio/SkillsSection";
import { TimelineSection } from "../components/portfolio/TimelineSection";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { cssAssetUrl, loadPortfolio } from "../lib/portfolio";
import { workspaceHref } from "../lib/agent";
import { PortfolioPortrait } from "../components/portfolio/PortfolioPortrait";
import type { PortfolioData } from "../types.portfolio";
import "../profile.css";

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
      <div className="pf flex min-h-[100dvh] items-center justify-center">
        <p className="flex items-center gap-3 text-[13px] text-[var(--pf-ink-soft)]">
          <span className="pf-status-dot" aria-hidden="true" />
          {loading ? "正在读取经历" : "暂时无法读取经历资料"}
        </p>
      </div>
    );
  }

  return (
    <div className="pf profile-studio min-h-[100dvh]">
      <SiteHeader identity={data.identity} contact={data.contact} />
      <main>
        <section className="profile-masthead" style={{ "--portrait-scene": cssAssetUrl("assets/observatory-walkway.webp") } as CSSProperties}>
          <div className="profile-hero-inner">
            <div className="profile-intro">
              <p className="profile-name-en">{data.identity.nameEn}</p>
              <h1>{data.identity.name}</h1>
              <p className="profile-role">{data.identity.headline}</p>
              {data.identity.location && <p className="profile-location"><MapPin size={15} aria-hidden="true" />{data.identity.location}</p>}
              <div className="profile-description">
                {data.hero.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              </div>
              <div className="profile-actions">
                {data.projects.some((p) => p.slug === "dosh-global") &&
                  <Link className="profile-action" to="/project/dosh-global">海外站 · 询盘分配 <ArrowUpRight size={16} aria-hidden="true" /></Link>}
                {data.projects.some((p) => p.slug === "lq-agent") &&
                  <Link className="profile-action" to="/project/lq-agent">职航 · 网申助手 <ArrowUpRight size={16} aria-hidden="true" /></Link>}
              </div>
            </div>
            <div className="profile-portrait" aria-hidden="true">
              <PortfolioPortrait compact />
            </div>
          </div>
        </section>
        <nav aria-label="个人资料章节" className="profile-chapters">
          {[
            { id: "experience", icon: BriefcaseBusiness, label: "工作与教育" },
            { id: "skills", icon: CodeXml, label: "专业技能" },
            { id: "contact", icon: Send, label: "求职与作品" },
          ].map(({ id, icon: Icon, label }) => <button type="button" key={id} onClick={() => {
            const target = document.getElementById(id);
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          }}><Icon size={17} aria-hidden="true" />{label}</button>)}
        </nav>
        <TimelineSection data={data} />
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
