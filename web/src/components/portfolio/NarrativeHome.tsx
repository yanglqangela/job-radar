import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Mouse, Route } from "lucide-react";
import { PortfolioPortrait } from "./PortfolioPortrait";
import type { PortfolioData } from "../../types.portfolio";
import { assetUrl } from "../../lib/portfolio";
import { buildJourneyStops } from "../../lib/portfolioJourney";
import { useJourneyMotion } from "../../hooks/useJourneyMotion";
import { studyFor } from "../../lib/exhibits";
import { ExhibitPortal } from "./ExhibitPortal";
import { JourneyScenery } from "./JourneyScenery";
import { SiteHeader } from "./SiteHeader";
import "../../portfolio-journey.css";

// The public data loads asynchronously. The browser can otherwise restore
// scroll before this page is tall enough to reach the previous stop.
const visits = new Map<string, { station: number; exhibit: number }>();

export function NarrativeHome({ data }: { data: PortfolioData }) {
  const { hash, key } = useLocation();
  const { identity } = data;
  const stops = useMemo(() => buildJourneyStops(data), [data]);
  const end = stops.length;
  const route = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const focusDock = useRef(false);
  const mobileIndex = useRef<HTMLElement>(null);
  const [initial] = useState(() => Math.min(end, visits.get(key)?.station ?? 0));
  const [station, setStation] = useState(initial);
  const [exhibit, setExhibit] = useState(() => {
    const saved = visits.get(key)?.exhibit ?? 0;
    return saved < data.projects.length ? saved : 0;
  });
  const travel = useJourneyMotion(route, stage, end, initial, setStation);
  const featured = data.hero.featured?.flatMap(feature => {
    const project = data.projects.find(item => item.slug === feature.slug);
    return project ? [{ ...feature, art: studyFor(project, true) || project.cover }] : [];
  }) ?? [];
  const current = stops[station];
  const education = stops[0].description.split(" · ");
  const atDock = station === end;
  const markers = [...stops.map((stop, i) => ({
    title: stop.title,
    label: i === 0 ? "序章" : stop.period?.match(/\d{4}(?:[./]\d{2})?/)?.[0] || stop.label,
  })), { title: "项目展厅入口", label: "展厅" }];

  useEffect(() => {
    visits.set(key, { station, exhibit });
    if (visits.size > 16) visits.delete(visits.keys().next().value!);
  }, [key, station, exhibit]);

  useEffect(() => {
    const list = mobileIndex.current;
    const active = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && active && list.scrollWidth > list.clientWidth) {
      list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
    }
    if (atDock && focusDock.current) {
      stage.current?.querySelector<HTMLElement>(".museum-entrance")?.focus({ preventScroll: true });
      focusDock.current = false;
    }
  }, [station, atDock]);

  if (hash === "#projects") return <Navigate to="/projects" replace />;
  if (hash === "#skills") return <Navigate to="/skills" replace />;
  if (hash === "#agent") return <Navigate to="/agent" replace />;
  if (hash === "#career") return <Navigate to="/unlock" replace />;

  return (
    <div className="exhibit journey-route" ref={route} style={{ "--station-count": end } as CSSProperties}>
      <div className="journey-stage" ref={stage} data-scene={atDock ? "dock" : station === 0 ? "intro" : "story"}
        style={{ "--journey-progress": station / end } as CSSProperties}>
        <JourneyScenery />
        <SiteHeader identity={identity} contact={data.contact} />
        <main className="journey-room">
          {station > 0 && <nav ref={mobileIndex} className="journey-index" aria-label="跳转到经历节点">
            {markers.map(({ label, title }, i) =>
              <button key={i} type="button" aria-label={`${label} · ${title}`}
                aria-current={i === station ? "step" : undefined} data-past={i < station}
                onClick={() => travel(i)}>{label}</button>)}
          </nav>}
          <div className="journey-people" aria-hidden="true">
            <div className="journey-portrait"><PortfolioPortrait /></div>
            {station >= end - 1 && <div className="journey-presenter">
              <img className="journey-host" alt="" fetchpriority="low" decoding="async"
                src={assetUrl("assets/navigator-host.webp")} />
            </div>}
            <img className="journey-companion" src={assetUrl("assets/studio-guide.webp")} alt="" decoding="async" />
          </div>

          <div className={station === 0 ? "journey-hello" : "sr-only"}>
            <span>{data.hero.eyebrow || "你好，我是"}</span>
            <h1>
              <strong>{identity.name}</strong>
              {identity.nameEn && <em lang="en">{identity.nameEn}</em>}
              {identity.headline && <small>{identity.headline.split(" / ").map((role, i) =>
                <span key={i}>{i > 0 && <span className="journey-role-divider"> / </span>}{role}</span>
              )}</small>}
            </h1>
            {station === 0 && <>
              <p className="journey-degree">
                {education.length === 3 ? <>{education[0]} · {education[1]}<span className="journey-dot"> · </span><span>{education[2]}</span></> : current.description}
              </p>
              <div className="journey-links">
                <Link className="journey-resume" to="/projects?view=gallery">进入项目展厅 <ArrowUpRight size={18} aria-hidden="true" /></Link>
                <Link className="journey-about" to="/about">经历与技能 <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            </>}
          </div>

          {atDock && (
            <nav className="journey-memories" aria-label="回看沿途经历">
              <span>沿途经历</span>
              <ol>
                {stops.map((stop, index) => (
                  <li key={stop.key}><button type="button" onClick={() => travel(index)}>
                    {stop.organization && <small>{stop.organization}</small>}
                    <span>{index === 0 ? stop.label : stop.title}</span>
                  </button></li>
                ))}
              </ol>
              {data.contact.links.length > 0 && <div className="journey-contact">
                {data.contact.links.slice(0, 2).map((link) =>
                  <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
              </div>}
            </nav>
          )}

          {current?.study && (
            <div className="journey-study" aria-hidden="true">
              <div className="journey-plinth">
                <span className="journey-light" key={current.key} />
                <img className="journey-base" src={assetUrl("assets/gallery/turntable.webp")} alt="" />
                <img className="journey-object" key={current.study}
                  src={assetUrl(`assets/gallery/${current.study}.webp`)}
                  srcSet={`${assetUrl(`assets/gallery/${current.study}-sm.webp`)} 320w, ${assetUrl(`assets/gallery/${current.study}.webp`)} ${current.study === "sleep-watch" ? 840 : 1402}w`}
                  sizes="(max-width: 660px) 60vw, min(32vw, 440px)"
                  alt="" draggable={false} />
              </div>
            </div>
          )}

          <div className="journey-story" aria-live="polite" aria-atomic="true">
            {current && (
              <article className="journey-bubble" key={current.key}>
                {station !== 0 && <div className="journey-bubble-label">
                  {current.label}{current.period && <><i aria-hidden="true" />{current.period}</>}
                </div>}
                {station === 0 ? <div className="journey-project-heading">
                  <h2>代表项目</h2>
                  <Link to="/projects?view=directory">全部 {data.projects.length} 个项目 <ArrowUpRight size={16} aria-hidden="true" /></Link>
                </div> : <h2>{current.title}</h2>}
                {(current.organization || current.location) && <p className="journey-meta">
                  {[current.organization, current.location].filter(Boolean).join(" · ")}
                </p>}
                {station === 0 ? <nav className="journey-features" aria-label="精选项目">
                  {featured.map(({ slug, label, focus, lines, art }) => (
                    <Link key={slug} to={`/project/${slug}`}>
                      {art && <img className="journey-miniature" src={assetUrl(art)} alt="" decoding="async" />}
                      <span>
                        <strong>{label}<small>{focus}</small></strong>
                        {lines.map((line, i) => <span key={i} className="journey-task">{line}</span>)}
                      </span>
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </Link>
                  ))}
                  {!featured.length && <Link to="/projects?view=gallery">查看项目展厅 <ArrowUpRight size={18} aria-hidden="true" /></Link>}
                </nav> : current.description && <p className="journey-description">{current.description}</p>}
              </article>
            )}
          </div>

          {station >= end - 1 && <div className="journey-dock" data-arrived={atDock}
            aria-hidden={!atDock} ref={(node) => { if (node) node.inert = !atDock; }}>
            <ExhibitPortal projects={data.projects} index={exhibit} select={setExhibit} />
          </div>}
        </main>

        <footer className="journey-controls">
          <nav className="journey-track-status" aria-label="经历时间线">
            <div className="journey-line">
              {markers.map(({ label, title }, i) =>
                <button type="button" key={i} aria-current={i === station ? "step" : undefined} data-past={i < station}
                  title={title} aria-label={`${label} · ${title}`} onClick={() => travel(i)}>
                  <span>{label}</span>
                </button>)}
            </div>
            <span>{String(station + 1).padStart(2, "0")} / {String(end + 1).padStart(2, "0")}</span>
          </nav>
          <div className="journey-actions">
            {station === 0 && <Link className="journey-resume" to="/projects?view=gallery">进入项目展厅 <ArrowUpRight size={17} aria-hidden="true" /></Link>}
            {station > 0 && <button type="button" className="journey-prev" aria-label="返回上一站" onClick={() => travel(station, -1)}><ArrowLeft size={18} aria-hidden="true" /></button>}
            {atDock ? <Link className="journey-about" to="/skills">进入 Skill 展厅 <ArrowUpRight size={17} aria-hidden="true" /></Link> : <>
              <span className="journey-hint"><Mouse size={16} aria-hidden="true" /> 向下滚动</span>
              <button type="button" className="journey-next" onClick={(event) => {
                focusDock.current = travel(station, 1) === end && event.detail === 0;
              }}>
                {station === 0 && <Route className="journey-route-icon" size={17} aria-hidden="true" />}
                {station === 0 ? "沿时间线浏览" : station === end - 1 ? "前往展示台" : "下一站"} <ArrowDown size={16} aria-hidden="true" />
              </button>
            </>}
          </div>
        </footer>
      </div>
    </div>
  );
}
