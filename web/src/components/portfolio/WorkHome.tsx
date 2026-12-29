import { useLayoutEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUpRight, FileText, MapPin, MoveRight } from "lucide-react";
import { agentHref } from "../../lib/agent";
import { assetUrl } from "../../lib/portfolio";
import { casePath } from "../../lib/galleryNavigation";
import { linkForDirection, resumePath, selectedDirection } from "../../lib/resume";
import { exhibitTitle } from "../../lib/exhibits";
import type { PortfolioData, PortfolioProject } from "../../types.portfolio";
import { FormExample } from "./CaseExamples";
import { ContributionIndex, SelectedContributions } from "./Contributions";
import { SiteHeader } from "./SiteHeader";

function ProjectImage({ item }: { item: PortfolioProject }) {
  if (item.slug === "lq-agent" && !item.screenshots.length) return <FormExample />;
  const shot = item.cover === "assets/projects/dosh-cover.jpg" ? "assets/fieldnotes/dosh.webp"
    : item.cover || item.screenshots.find(s => s.src)?.src;
  if (!shot) return <div className="work-quote">{item.implementation || item.name}</div>;
  return <div className="work-photo">
    {shot && <img alt="" loading="lazy" decoding="async" src={assetUrl(shot)} />}
    {item.slug === "dosh-global" && <span aria-hidden="true">DO<span>&amp;</span>SH</span>}
  </div>;
}

function WorkList({ projects, filter = "" }: { projects: PortfolioProject[]; filter?: string }) {
  const [params] = useSearchParams();
  return <ul className="work-list">
    {projects.map(item => <li key={item.slug}>
      <Link to={linkForDirection(casePath(item.slug, filter), selectedDirection(params))}>
        <span><strong>{item.name}</strong><small>{item.stack.slice(0, 3).join("  /  ")}</small></span>
        <span className="work-list-brief">{item.pitch}</span>
        <ArrowUpRight size={20} aria-hidden="true" />
      </Link>
    </li>)}
  </ul>;
}

function WorkFooter({ data }: { data: PortfolioData }) {
  const [params] = useSearchParams();
  return <footer className="work-footer paper-width">
    <Link className="work-signoff" to="/about">{data.identity.name} · {data.identity.nameEn}</Link>
    <nav aria-label="更多入口">
      <Link to={resumePath(selectedDirection(params))}>查看简历</Link>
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
          <h1>{hero.eyebrow || "你好，我是"}<span>{identity.name}
            <svg viewBox="0 0 230 16" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q87 -2 226 6 C157 5 70 12 35 15" /></svg>
          </span></h1>
          <p className="work-direction">求职方向<span>{identity.headline}</span></p>
          {hero.title && <p className="work-preface">{hero.title}</p>}
          <div className="work-actions">
            <Link to="/resume"><FileText size={17} aria-hidden="true" />产品简历</Link>
            <Link to="/resume?focus=tech"><FileText size={17} aria-hidden="true" />技术简历</Link>
            <button type="button" onClick={() => {
              const section = document.getElementById("selected-work");
              section?.focus({ preventScroll: true });
              section?.scrollIntoView({ block: "start" });
            }}>看项目 <ArrowDown size={16} aria-hidden="true" /></button>
          </div>
        </div>
        <figure className="work-scene">
          <img src={assetUrl("assets/fieldnotes/chongqing-780.webp")}
            srcSet={`${assetUrl("assets/fieldnotes/chongqing-780.webp")} 780w, ${assetUrl("assets/fieldnotes/chongqing-1350.webp")} 1350w`}
            sizes="(max-width: 640px) 90vw, (max-width: 820px) 390px, (max-width: 1360px) 49vw, 655px"
            width="1350" height="760" alt="山城的书桌，窗外有跨江大桥和索道，桌上有猫耳机器人。" fetchpriority="high" />
        </figure>
      </section>
      {jobs.length > 0 && <section className="work-jobs" aria-label="工作经历">
          <div className="work-cap"><h2>工作经历</h2>
            <Link to="/about">完整经历 <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
          {jobs.map(item => <div className="work-job" key={item.org + item.period}>
            <div><strong>{item.org}</strong><time>{item.period}</time></div>
            <p>{item.role}{item.location && <span><MapPin size={13} aria-hidden="true" />{item.location}</span>}</p>
            {item.bullets[0] && <div className="work-result">{item.bullets[0]}</div>}
          </div>)}
      </section>}
      <section id="selected-work" className="work-selected" tabIndex={-1}>
        <div className="work-section-title"><h2>项目手记</h2>
          <Link to="/projects">全部 {projects.length} 个项目 <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="work-pair">
          {selected.map((item, index) => <article key={item.slug}>
            <Link to={casePath(item.slug)}>
              <div className="work-visual"><ProjectImage item={item} /></div>
              <div className="work-title">
                <span aria-hidden="true">{String(index+1).padStart(2, "0")}</span>
                <h3>{exhibitTitle(item)[0]}</h3>
                <MoveRight size={24} aria-hidden="true" />
              </div>
              <p className="work-question">{item.pitch}</p>
              {item.strengths?.[0] && item.technicalStrengths?.[0] && <p className="work-finding">
                {[item.strengths[0].title, item.strengths[1]?.title, item.technicalStrengths[0].title, item.technicalStrengths[1]?.title].filter(Boolean).join(" · ")}
              </p>}
            </Link>
          </article>)}
        </div>
      </section>
      <SelectedContributions />
      {other.length > 0 && <section className="work-more">
        <div className="work-section-title"><h2>其他项目</h2><Link to="/projects">按类别查看 <ArrowRight size={16} aria-hidden="true" /></Link></div>
        <WorkList projects={other} />
      </section>}
    </main>
    <WorkFooter data={data} />
  </div>;
}

export function ProjectIndex({ data, openSource = false }: { data: PortfolioData; openSource?: boolean }) {
  const [params, setParams] = useSearchParams();
  const { projects } = data;
  const categories = [...new Set(projects.flatMap(p => p.category ? [p.category] : []))];
  const value = params.get("category") || "";
  const active = categories.includes(value) ? value : "";
  const items = active ? projects.filter(p => p.category === active) : projects;
  useReadingPosition();
  if (openSource) return <div className="paper-site work-index">
    <SiteHeader identity={data.identity} contact={data.contact} />
    <main className="paper-width"><ContributionIndex /></main>
    <WorkFooter data={data} />
  </div>;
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
            onClick={() => {
              const next = new URLSearchParams(params);
              if (category) next.set("category", category);
              else next.delete("category");
              setParams(next, { replace: true });
            }}>{category || "全部"}</button>)}
      </div>
      <WorkList projects={items} filter={active} />
    </main>
    <WorkFooter data={data} />
  </div>;
}
