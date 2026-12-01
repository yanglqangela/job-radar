import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import type { PortfolioData } from "../../types.portfolio";
import { agentHref, workspaceHref } from "../../lib/agent";
import { assetUrl } from "../../lib/portfolio";
import { buildJourneyStops } from "../../lib/portfolioJourney";
import { ExhibitPortal } from "./ExhibitPortal";
import { JourneyScenery } from "./JourneyScenery";
import "../../portfolio-journey.css";

export function NarrativeHome({ data }: { data: PortfolioData }) {
  const { hash } = useLocation();
  const { identity } = data;
  const stops = useMemo(() => buildJourneyStops(data), [data]);
  const end = stops.length;
  const route = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const focusDock = useRef(false);
  const [station, setStation] = useState(0);
  const current = stops[station];
  const atDock = station === end;

  useEffect(() => {
    if (atDock && focusDock.current) {
      stage.current?.querySelector<HTMLElement>(".museum-entrance")?.focus({ preventScroll: true });
      focusDock.current = false;
    }
  }, [atDock]);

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
    scene.addEventListener("pointermove", look, { passive: true });
    scene.addEventListener("pointerleave", resetLook);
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
        <header className="exhibit-nav exhibit-width journey-nav">
          <Link className="exhibit-brand" to="/" onClick={() => travel(0)}><span aria-hidden="true" />{identity.name}</Link>
          <nav aria-label="首页导航">
            <Link to="/about">关于我</Link>
            <a href={agentHref()}>Agent</a>
            <a href={workspaceHref()}>求职雷达</a>
            <Link to="/edit">编辑入口</Link>
          </nav>
        </header>
        <main className="journey-room">
          <div className="journey-people" aria-hidden="true">
            <div className="journey-portrait"><img src={assetUrl("assets/hero-character.png")} alt="" fetchPriority="high" /></div>
            <div className="journey-walker">
              <div className="journey-walk-cycle">
                <img src={assetUrl("assets/journey-walk.webp")} alt="" decoding="async" />
              </div>
            </div>
            <div className="portal-robot"><div><img src={assetUrl("assets/hero-character.png")} alt="" /></div></div>
          </div>

          <h1 className={station === 0 ? "journey-hello" : "sr-only"}>
            <span>你好，我是</span>
            <strong>{identity.name}</strong>
            {identity.headline && <small>{identity.headline}</small>}
          </h1>

          {station > 0 && (
            <nav className="journey-memories" aria-label="回看沿途经历">
              <span>沿途经历</span>
              <ol>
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
                <div className="journey-bubble-label"><i aria-hidden="true" />{current.label}</div>
                <h2>{station === 0 ? data.hero.title || identity.headline || identity.name : current.title}</h2>
                {current.meta && <p className="journey-meta">{current.meta}</p>}
                {current.description && <p className="journey-description">{current.description}</p>}
              </article>
            )}
          </div>

          {station >= end - 1 && <div className="journey-dock" data-arrived={atDock}
            aria-hidden={!atDock} ref={(node) => { if (node) node.inert = !atDock; }}>
            <ExhibitPortal projectCount={data.projects.length} projects={data.projects} />
          </div>}
        </main>

        <footer className="journey-controls">
          <div className="journey-track-status" aria-label="参观进度">
            <div className="journey-line"><i /></div>
            <span>{String(station + 1).padStart(2, "0")} / {String(end + 1).padStart(2, "0")}</span>
          </div>
          <div className="journey-actions">
            {station > 0 && <button type="button" className="journey-prev" aria-label="返回上一站" onClick={() => travel(station - 1)}>←</button>}
            {atDock ? <span className="journey-hint">点击展台进入展厅</span> : <>
              <span className="journey-hint">向下滚动，跟我往前走</span>
              <button type="button" className="journey-next" onClick={(event) => {
                focusDock.current = station + 1 === end && event.detail === 0;
                travel(station + 1);
              }}>
                {station === end - 1 ? "前往项目台" : "向前走"} <span aria-hidden="true">↓</span>
              </button>
            </>}
          </div>
        </footer>
      </div>
    </div>
  );
}
