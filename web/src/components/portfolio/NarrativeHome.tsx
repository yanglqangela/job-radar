import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Mouse } from "lucide-react";
import { PortfolioPortrait } from "./PortfolioPortrait";
import type { PortfolioData } from "../../types.portfolio";
import { assetUrl } from "../../lib/portfolio";
import { buildJourneyStops } from "../../lib/portfolioJourney";
import { studyFor } from "../../lib/exhibits";
import { ExhibitPortal } from "./ExhibitPortal";
import { JourneyScenery } from "./JourneyScenery";
import { SiteHeader } from "./SiteHeader";
import "../../portfolio-journey.css";

export function NarrativeHome({ data }: { data: PortfolioData }) {
  const { hash } = useLocation();
  const { identity } = data;
  const stops = useMemo(() => buildJourneyStops(data), [data]);
  const end = stops.length;
  const route = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const focusDock = useRef(false);
  const historyList = useRef<HTMLOListElement>(null);
  const [station, setStation] = useState(0);
  const [walking, setWalking] = useState(false);
  const [walkReady, setWalkReady] = useState(false);
  const featured = data.hero.featured?.flatMap(feature => {
    const project = data.projects.find(item => item.slug === feature.slug);
    return project ? [{ ...feature, art: studyFor(project, true) || project.cover }] : [];
  }) ?? [];
  const current = stops[station];
  const education = stops[0].description.split(" · ");
  const atDock = station === end;
  const markers = [...stops.map((stop, i) => ({
    title: stop.title,
    label: i === 0 ? "序章" : stop.meta?.match(/\d{4}[./]\d{2}/)?.[0] || stop.label,
  })), { title: "项目展厅入口", label: "展厅" }];

  useEffect(() => {
    const list = historyList.current;
    if (list && list.scrollWidth > list.clientWidth) list.scrollLeft = list.scrollWidth;
    if (atDock && focusDock.current) {
      stage.current?.querySelector<HTMLElement>(".museum-entrance")?.focus({ preventScroll: true });
      focusDock.current = false;
    }
  }, [station, atDock]);

  useEffect(() => {
    const container = route.current;
    const scene = stage.current;
    if (!container || !scene) return;
    const viewport = scene;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let time = 0;
    let progress = 0;
    let target = 0;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;
    let phase = 0;
    let pace = 0;
    let previousStation = -1;
    let requestedWalk = false;

    function draw(now: number) {
      frame = 0;
      const dt = time ? Math.min(now - time, 50) : 16;
      time = now;
      const blend = motion.matches ? 1 : 1 - Math.exp(-dt / 85);
      const previous = progress;
      progress += (target - progress) * blend;
      x += (targetX - x) * blend;
      y += (targetY - y) * blend;
      if (Math.abs(target - progress) < .00015) progress = target;

      // Limit cadence on large wheel jumps, then ease to a halt as the camera settles.
      const desiredPace = motion.matches ? 0 : Math.min(1.25, Math.abs(progress - previous) * end * 1400 / dt);
      pace = motion.matches ? 0 : pace + (desiredPace - pace) * (1 - Math.exp(-dt / 110));
      phase = (phase + pace * dt / 1000) % 1;
      const step = progress * end;
      viewport.style.setProperty("--journey-progress", progress.toFixed(5));
      viewport.style.setProperty("--turn", String(Math.min(1, step * 1.8)));
      viewport.style.setProperty("--approach", String(Math.max(0, step - end + 1)));
      viewport.style.setProperty("--look-x", x.toFixed(3));
      viewport.style.setProperty("--look-y", y.toFixed(3));
      const frameIndex = Math.floor(phase * 32);
      viewport.style.setProperty("--walk-x", (frameIndex % 8 * -12.5) + "%");
      viewport.style.setProperty("--walk-y", (Math.floor(frameIndex / 8) * -25) + "%");
      const nextStation = step >= end - .08 ? end : Math.min(end - 1, Math.floor(step + .5));
      if (previousStation !== nextStation) {
        previousStation = nextStation;
        setStation(nextStation);
      }
      if (progress !== target || pace > .012 || Math.abs(x - targetX) + Math.abs(y - targetY) > .002) {
        frame = requestAnimationFrame(draw);
      } else {
        time = 0;
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function measure() {
      if (!container) return;
      const bounds = container.getBoundingClientRect();
      const distance = Math.max(1, bounds.height - viewport.offsetHeight);
      target = Math.min(1, Math.max(0, -bounds.top / distance));
      if (target > 0 && !requestedWalk) {
        requestedWalk = true;
        setWalking(true);
      }
      schedule();
    }
    function look(event: PointerEvent) {
      if (motion.matches || event.pointerType !== "mouse") return;
      const bounds = viewport.getBoundingClientRect();
      targetX = 2 * (event.clientX - bounds.left) / bounds.width - 1;
      targetY = 2 * (event.clientY - bounds.top) / bounds.height - 1;
      schedule();
    }
    function resetLook() {
      targetX = 0;
      targetY = 0;
      schedule();
    }
    const resize = new ResizeObserver(measure);
    resize.observe(container);
    resize.observe(scene);
    window.addEventListener("scroll", measure, { passive: true });
    viewport.addEventListener("pointermove", look, { passive: true });
    viewport.addEventListener("pointerleave", resetLook);
    motion.addEventListener("change", resetLook);
    measure();
    progress = target;
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", measure);
      viewport.removeEventListener("pointermove", look);
      viewport.removeEventListener("pointerleave", resetLook);
      motion.removeEventListener("change", resetLook);
      cancelAnimationFrame(frame);
    };
  }, [end]);

  function travel(index: number) {
    if (!route.current || !stage.current) return;
    const bounds = route.current.getBoundingClientRect();
    const distance = bounds.height - stage.current.offsetHeight;
    window.scrollTo({
      top: window.scrollY + bounds.top + distance * index / end,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  if (hash === "#projects") return <Navigate to="/projects" replace />;
  if (hash === "#agent") return <Navigate to="/agent" replace />;
  if (hash === "#career") return <Navigate to="/unlock" replace />;

  return (
    <div className="exhibit journey-route" ref={route} style={{ "--station-count": end } as CSSProperties}>
      <div className="journey-stage" ref={stage} data-scene={atDock ? "dock" : station === 0 ? "intro" : "story"}>
        <JourneyScenery />
        <SiteHeader identity={identity} contact={data.contact} />
        <main className="journey-room">
          <div className="journey-people" aria-hidden="true" data-ready={walkReady}>
            <div className="journey-portrait"><PortfolioPortrait /></div>
            {walking && <div className="journey-walker">
              <div className="journey-walk-cycle">
                <img src={assetUrl("assets/journey-walk.webp")} alt="" decoding="async" onLoad={() => setWalkReady(true)} />
              </div>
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
                <Link className="journey-resume" to="/projects">进入项目展厅 <ArrowUpRight size={18} aria-hidden="true" /></Link>
                <Link className="journey-about" to="/about">经历与技能 <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            </>}
          </div>

          {station > 0 && (
            <nav className="journey-memories" aria-label="回看沿途经历">
              <span>沿途经历</span>
              <ol ref={historyList} onScroll={({ currentTarget }) =>
                currentTarget.toggleAttribute("data-overflow", currentTarget.scrollLeft > 1)}>
                {stops.slice(0, station).map((stop, index) => (
                  <li key={stop.key}><button type="button" onClick={() => travel(index)}>
                    {stop.meta && <small>{stop.meta.split(" · ")[0]}</small>}
                    <span>{index === 0 ? stop.label : stop.title}</span>
                  </button></li>
                ))}
              </ol>
              {atDock && data.contact.links.length > 0 && <div className="journey-contact">
                {data.contact.links.slice(0, 2).map((link) =>
                  <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
              </div>}
            </nav>
          )}

          <div className="journey-story" aria-live="polite" aria-atomic="true">
            {current && (
              <article className="journey-bubble" key={current.key}>
                {station !== 0 && <div className="journey-bubble-label"><i aria-hidden="true" />{current.label}</div>}
                {station === 0 ? <div className="journey-project-heading">
                  <h2>代表项目</h2>
                  <Link to="/projects?view=directory">全部 {data.projects.length} 个项目 <ArrowUpRight size={16} aria-hidden="true" /></Link>
                </div> : <h2>{current.title}</h2>}
                {current.meta && <p className="journey-meta">{current.meta}</p>}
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
                  {!featured.length && <Link to="/projects">查看项目展厅 <ArrowUpRight size={18} aria-hidden="true" /></Link>}
                </nav> : current.description && <p className="journey-description">{current.description}</p>}
              </article>
            )}
          </div>

          {station >= end - 1 && <div className="journey-dock" data-arrived={atDock}
            aria-hidden={!atDock} ref={(node) => { if (node) node.inert = !atDock; }}>
            <ExhibitPortal projects={data.projects} />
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
            {station === 0 && <Link className="journey-resume" to="/projects">进入项目展厅 <ArrowUpRight size={17} aria-hidden="true" /></Link>}
            {station > 0 && <button type="button" className="journey-prev" aria-label="返回上一站" onClick={() => travel(station - 1)}><ArrowLeft size={18} aria-hidden="true" /></button>}
            {atDock ? <span className="journey-hint">点击展台进入展厅</span> : <>
              <span className="journey-hint"><Mouse size={16} aria-hidden="true" /> 向下滚动</span>
              <button type="button" className="journey-next" onClick={(event) => {
                focusDock.current = station + 1 === end && event.detail === 0;
                travel(station + 1);
              }}>
                {station === 0 ? "沿时间线浏览" : station === end - 1 ? "前往项目台" : "下一站"} <ArrowDown size={16} aria-hidden="true" />
              </button>
            </>}
          </div>
        </footer>
      </div>
    </div>
  );
}
