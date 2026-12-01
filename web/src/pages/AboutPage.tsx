import { type CSSProperties, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ContactFooter } from "../components/portfolio/ContactFooter";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { SkillsSection } from "../components/portfolio/SkillsSection";
import { TimelineSection } from "../components/portfolio/TimelineSection";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { assetUrl, cssAssetUrl, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData } from "../types.portfolio";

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
      <SiteHeader identity={data.identity} workspace={data.workspace} />
      <main>
        <section className="profile-masthead" style={{ "--portrait-scene": cssAssetUrl("assets/observatory-walkway.webp") } as CSSProperties}>
          <div className="profile-hero-inner">
            <div className="profile-intro">
              <p className="profile-name-en">{data.identity.nameEn}</p>
              <h1>{data.identity.name}</h1>
              <p className="profile-role">{data.identity.headline}</p>
              <p className="profile-description">{data.hero.paragraphs[0]}</p>
              <Link className="profile-action" to="/practices">查看工程实践 <span aria-hidden="true">↗</span></Link>
            </div>
            <div className="profile-portrait" aria-hidden="true">
              <img src={assetUrl("assets/hero-character.png")} alt="" fetchPriority="high" />
            </div>
          </div>
        </section>
        <TimelineSection data={data} />
        <SkillsSection data={data} />
        <ContactFooter data={data} />
      </main>
    </div>
  );
}
