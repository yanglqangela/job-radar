import { useLayoutEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUpRight, FileText, MapPin } from "lucide-react";
import { agentHref } from "../../lib/agent";
import { assetUrl } from "../../lib/portfolio";
import { casePath } from "../../lib/galleryNavigation";
import { exhibitTitle } from "../../lib/exhibits";
import type { PortfolioData, PortfolioProject } from "../../types.portfolio";
import { MatchExample } from "./CaseExamples";
import { SiteHeader } from "./SiteHeader";

function ProjectImage({ item }: { item: PortfolioProject }) {
  if (item.slug === "lq-agent") return <MatchExample />;
  const shot = item.screenshots.find(s => s.src)?.src || item.cover;
  return <div className="work-photo">
    {shot && <img alt="" src={assetUrl(shot)} />}
    {item.slug === "dosh-global" && <span aria-hidden="true">DO<span>&amp;</span>SH</span>}
  </div>;
}

function WorkList({ projects, filter = "" }: { projects: PortfolioProject[]; filter?: string }) {
  return <ul className="work-list">
    {projects.map(item => <li key={item.slug}>
      <Link to={casePath(item.slug, filter)}>
        <span><strong>{item.name}</strong><small>{item.stack.slice(0, 3).join("  /  ")}</small></span>
        <span className="work-list-brief">{item.contribution || item.pitch}</span>
        <ArrowUpRight size={20} aria-hidden="true" />
      </Link>
    </li>)}
  </ul>;
}

function WorkFooter({ data }: { data: PortfolioData }) {
  return <footer className="work-footer paper-width">
    <span>{data.identity.name} · {data.identity.nameEn}</span>
    <nav aria-label="更多入口">
      <Link to="/resume">查看简历</Link>
      <Link to="/tour">逛个人展厅</Link>
      <a href={agentHref()}>向作品集提问</a>
      {data.contact.links.map(link => <a key={link.url} target="_blank" rel="noreferrer" href={link.url}>{link.label} ↗</a>)}
    </nav>
  </footer>;
}

// Restore the reader's position when coming back from a case, including after data loads.
const places = new Map<string, number>();
function useReadingPosition() {
  const { key } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: places.get(key) ?? 0, behavior: "instant" });
    return () => {
      places.set(key, window.scrollY);
      if (places.size > 30) places.delete(places.keys().next().value!);
    };
  }, [key]);
}

export function WorkHome({ data }: { data: PortfolioData }) {
  useReadingPosition();
  const { identity, hero, projects } = data;
  const featured = (hero.featured ?? []).flatMap(feature => {
    const item = projects.find(p => p.slug === feature.slug);
    return item ? [item] : [];
  });
  const selected = [...new Set([...featured, ...projects])].slice(0, 2);
  const other = projects.filter(item => !selected.includes(item));
  const jobs = data.timeline?.items.filter(item => item.kind === "work").slice(0, 2) ?? [];
  return <div className="paper-site work-home">
    <SiteHeader identity={identity} contact={data.contact} />
    <main className="paper-width">
      <section className="work-intro" aria-label="个人简介">
        <div className="work-identity">
          <p className="work-school">{hero.paragraphs[0]}</p>
          <h1>你好，我是<span>{identity.name}
            <svg viewBox="0 0 230 16" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q87 -2 226 6 C157 5 70 12 35 15" /></svg>
          </span></h1>
          <p className="work-direction">求职方向<span>{identity.headline}</span></p>
          <div className="work-actions">
            <Link to="/resume"><FileText size={17} aria-hidden="true" />查看简历</Link>
            <button type="button" onClick={() => document.getElementById("selected-work")?.scrollIntoView({block:"start"})}>看代表项目 <ArrowDown size={16} aria-hidden="true" /></button>
          </div>
        </div>
        {jobs.length > 0 && <div className="work-jobs">
          <div className="work-cap"><h2>工作经历</h2>
            <Link to="/about">完整经历 <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
          {jobs.map(item => <div className="work-job" key={item.org + item.period}>
            <div><strong>{item.org}</strong><time>{item.period}</time></div>
            <p>{item.role}{item.location && <span><MapPin size={13} aria-hidden="true" />{item.location}</span>}</p>
            {item.bullets[0] && <div className="work-result">{item.bullets[0]}</div>}
          </div>)}
        </div>}
      </section>
      <section id="selected-work" className="work-selected">
        <div className="work-section-title"><h2>代表项目</h2>
          <Link to="/projects">全部 {projects.length} 个项目 <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="work-pair">
          {selected.map(item => <article key={item.slug}>
            <Link to={casePath(item.slug)}>
              <div className="work-visual"><ProjectImage item={item} /></div>
              <div className="work-title"><h3>{exhibitTitle(item)[0]}</h3><ArrowUpRight size={22} aria-hidden="true" /></div>
              <p>{item.pitch}</p>
              {item.contribution && <p className="work-contribution"><span>我的分工</span>{item.contribution}</p>}
            </Link>
          </article>)}
        </div>
      </section>
      {other.length > 0 && <section className="work-more">
        <div className="work-section-title"><h2>其他项目</h2><Link to="/projects">按类别查看 <ArrowRight size={16} aria-hidden="true" /></Link></div>
        <WorkList projects={other} />
      </section>}
    </main>
    <WorkFooter data={data} />
  </div>;
}

export function ProjectIndex({ data }: { data: PortfolioData }) {
  const [params, setParams] = useSearchParams();
  const { projects } = data;
  const categories = [...new Set(projects.flatMap(p => p.category ? [p.category] : []))];
  const value = params.get("category") || "";
  const active = categories.includes(value) ? value : "";
  const items = active ? projects.filter(p => p.category === active) : projects;
  useReadingPosition();
  return <div className="paper-site work-index">
    <SiteHeader identity={data.identity} contact={data.contact} />
    <main className="paper-width">
      <div className="work-section-title">
        <h1>项目<span>{items.length}</span></h1>
        <Link to={active ? "/projects?" + new URLSearchParams({ view: "gallery", category: active }) : "/projects?view=gallery"}>切换到展厅 <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      <div className="work-filters" role="group" aria-label="按项目类别筛选">
        {["", ...categories].map(category =>
          <button type="button" aria-pressed={active === category} key={category}
            onClick={() => setParams(category ? { category } : {}, { replace: true })}>{category || "全部"}</button>)}
      </div>
      <WorkList projects={items} filter={active} />
    </main>
    <WorkFooter data={data} />
  </div>;
}
