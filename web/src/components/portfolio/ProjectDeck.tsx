import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, GripHorizontal, UserRound } from "lucide-react";
import { assetUrl } from "../../lib/portfolio";
import type { PortfolioProject } from "../../types.portfolio";
import { exhibitTitle, studyFor } from "../../lib/exhibits";
import { casePath, galleryPath } from "../../lib/galleryNavigation";

function ProjectCard({ project, active, index, category }: {
  project: PortfolioProject; active: boolean; index: number; category: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const [ratio, setRatio] = useState(1.5);
  const cover = project.cover || "";
  const study = studyFor(project);
  const image = [study, cover].find((src) => src && !failed.includes(src));
  const isObject = !!image && image === study;
  const [name, alias] = exhibitTitle(project);
  const kind = isObject ? "object" : "print";

  return (
    <Link to={casePath(project.slug, category) + (category ? "&" : "?") + "view=gallery"} className="work-card gallery-width" aria-label={`查看${project.name}案例`}
      tabIndex={active ? 0 : -1} draggable={false}>
      <div className="work-card-body">
        <p className="work-metadata">
          {project.category && <span>{project.category}</span>}{project.year && <time>{project.year}</time>}
        </p>
        <h2 aria-label={project.name} data-long={name.length > 8 || undefined}>
          <span>{name}</span>{alias && alias !== name && <em lang={alias === project.nameEn ? "en" : "zh"}>{alias}</em>}
        </h2>
        <p className="work-pitch">{project.pitch}</p>
        {project.contribution && <p className="work-credit">
          <UserRound size={15} aria-hidden="true" /><span className="sr-only">我的分工</span>{project.contribution}
        </p>}
        {project.stack.length > 0 ? <ul className="work-tools" aria-label="核心技术栈">
          {project.stack.slice(0, 4).map((tag) => <li key={tag}>{tag}</li>)}
        </ul> : project.implementation && <p className="work-implementation">{project.implementation}</p>}
        <span className="work-entry">阅读案例 <ArrowUpRight size={18} aria-hidden="true" /></span>
      </div>
      <div className="work-card-object" data-kind={kind} style={{ "--art-ratio": isObject ? 1.25 : ratio } as CSSProperties}>
        <div className="work-shadow" aria-hidden="true" />
        <div className="gallery-mount">
          {isObject && <img src={assetUrl("assets/gallery/turntable.webp")} alt=""
            className="gallery-turntable" width={1480} height={440} draggable={false} decoding="async" />}
          <div className="gallery-art" data-loupe={active && image ? "" : undefined}>
            {image ? <>
              <img className="gallery-original" src={assetUrl(image)} alt="" draggable={false}
                decoding="async" loading={active || index <= 1 ? "eager" : "lazy"} fetchpriority={active ? "high" : "auto"}
                onLoad={(event) => { const img = event.currentTarget; if (img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight); }}
                onError={() => setFailed((prev) => [...prev, image])} />
              {active && <>
                <span className="gallery-magnification" aria-hidden="true">
                  <img src={assetUrl(image)} alt="" draggable={false} />
                </span>
                <span className="gallery-loupe" aria-hidden="true"><i>1.8×</i></span>
              </>}
            </> : <span className="gallery-art-fallback">{alias || name}</span>}
          </div>
          {!isObject && <img className="gallery-print-support" src={assetUrl("assets/gallery/print-support.webp")}
            width={670} height={107} alt="" aria-hidden="true" draggable={false} loading="lazy" />}
        </div>
      </div>
    </Link>
  );
}

type Drag = { id: number; startX: number; startLeft: number; index: number; lastX: number; lastTime: number; speed: number; moved: boolean };

export function ProjectDeck({ projects, category, onTravel }: {
  projects: PortfolioProject[]; category: string; onTravel: (progress: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const slug = new URLSearchParams(location.search).get("project");
  const active = Math.max(0, projects.findIndex((project) => project.slug === slug));
  const current = useRef(active);
  const destination = useRef<number | null>(null);
  const drag = useRef<Drag | null>(null);
  const skipClick = useRef(false);
  const count = projects.length;

  const readPosition = useCallback(() => {
    const el = track.current;
    if (!el?.clientWidth) return;
    const position = Math.max(0, Math.min(count - 1, el.scrollLeft / el.clientWidth));
    el.style.setProperty("--position", position.toFixed(4));
    onTravel(count > 1 ? position / (count - 1) : 0);
    if (destination.current !== null && Math.abs(destination.current - position) < .002) destination.current = null;
    const index = Math.round(position);
    if (current.current !== index) {
      current.current = index;
      navigate(galleryPath(projects[index].slug, category), { replace: true, preventScrollReset: true });
    }
  }, [category, count, navigate, onTravel, projects]);

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) { onTravel(0); return; }
    let width = el.clientWidth;
    el.scrollLeft = current.current * width;
    let frame = 0;
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; readPosition(); });
    };
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        el.scrollLeft = current.current * width;
        destination.current = null;
      }
      readPosition();
    });
    readPosition();
    el.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(el);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); el.removeEventListener("scroll", onScroll); };
  }, [onTravel, readPosition]);

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    // URL changes via Back or a shared link should reposition the deck, not interrupt a drag.
    if (current.current !== active) {
      current.current = active;
      destination.current = null;
      el.scrollLeft = active * el.clientWidth;
      readPosition();
    }
    if (location.state?.restoreProject && projects[active].slug === slug) {
      el.querySelector<HTMLAnchorElement>(".work-card[tabindex='0']")?.focus({ preventScroll: true });
    }
  }, [active, location.state, projects, readPosition, slug]);

  useEffect(() => {
    const rail = film.current;
    const selected = rail?.children[active] as HTMLButtonElement | undefined;
    if (!rail || !selected || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollTo({ left: selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [active]);

  function go(index: number) {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(count - 1, index));
    destination.current = next;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const skip = Math.abs(next - current.current) > 1;
    el.scrollTo({ left: next * el.clientWidth, behavior: reduced || skip ? "instant" : "smooth" });
    if (skip && !reduced) el.animate([{ opacity: .58 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    destination.current = null;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    skipClick.current = false;
    drag.current = { id: event.pointerId, startX: event.clientX, startLeft: event.currentTarget.scrollLeft, index: current.current,
      lastX: event.clientX, lastTime: event.timeStamp, speed: 0, moved: false };
  }

  function dragTo(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId || !event.buttons) return;
    const el = event.currentTarget;
    const delta = event.clientX - state.startX;
    if (!state.moved) {
      if (Math.abs(delta) < 7) return;
      state.moved = true;
      el.setPointerCapture(event.pointerId);
      el.setAttribute("data-dragging", "");
    }
    const speed = (event.clientX - state.lastX) / Math.max(8, event.timeStamp - state.lastTime);
    state.speed = .4 * state.speed + .6 * speed;
    state.lastTime = event.timeStamp;
    state.lastX = event.clientX;
    el.scrollLeft = state.startLeft - delta;
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    if (!state.moved) return;
    const el = event.currentTarget;
    skipClick.current = true;
    el.removeAttribute("data-dragging");
    if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
    const distance = state.startX - state.lastX;
    const speed = event.timeStamp - state.lastTime > 100 ? 0 : -state.speed;
    let next = Math.round((state.startLeft + distance + speed * 150) / el.clientWidth);
    if (cancelled) next = Math.round(el.scrollLeft / el.clientWidth);
    else if (next === state.index && (Math.abs(distance) > Math.min(96, el.clientWidth * .16) || Math.abs(speed) > .48)) {
      next += Math.sign(distance);
    }
    go(next);
  }

  if (!count) return <p className="gallery-empty">这个展厅还没有项目。</p>;

  return (
    <section className="gallery-deck" aria-label="项目展品" aria-roledescription="轮播">
      <div ref={track} className="gallery-track" tabIndex={0} aria-label="横向浏览项目，使用左右方向键切换"
        onKeyDown={(event) => {
          const index = destination.current ?? current.current;
          const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: count - 1 }[event.key];
          if (target === undefined) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          go(target);
        }}
        onWheel={() => { destination.current = null; }}
        onPointerDown={startDrag} onPointerMove={dragTo} onPointerUp={(event) => finishDrag(event)}
        onPointerCancel={(event) => finishDrag(event, true)} onLostPointerCapture={(event) => finishDrag(event, true)}
        onClickCapture={(event) => {
          if (!skipClick.current || !event.detail) return;
          skipClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}>
        {projects.map((project, index) => (
          <div className="gallery-bay" key={project.slug} aria-hidden={active !== index} style={{ "--bay": index } as CSSProperties}>
            <ProjectCard project={project} active={active === index} index={index} category={category} />
          </div>
        ))}
      </div>
      <div className="gallery-console gallery-width" data-single={count === 1}>
        <div className="gallery-position" role="status" aria-live="polite" aria-atomic="true">
          <span className="sr-only">第 {active + 1} 件，共 {count} 件展品</span>
          <span aria-hidden="true"><b>{String(active + 1).padStart(2, "0")}</b> / {String(count).padStart(2, "0")}</span>
        </div>
        <div className="gallery-film" ref={film} role="group" aria-label="展品索引">
          {projects.map((project, index) => {
            const thumb = studyFor(project, true) || project.cover;
            const [title] = exhibitTitle(project);
            return <button key={project.slug} type="button" aria-label={`浏览${project.name}`} title={project.name}
              aria-pressed={index === active} onClick={() => go(index)}>
              <span className="gallery-film-title" aria-hidden="true">{title}</span>
              {thumb && <img src={assetUrl(thumb)} alt="" draggable={false} loading="lazy"
                onError={(event) => { event.currentTarget.hidden = true; }} />}
            </button>;
          })}
        </div>
        <div className="gallery-controls">
          <span><GripHorizontal size={14} aria-hidden="true" /> 拖动浏览</span>
          <button type="button" disabled={active === 0} aria-label="上一个项目" onClick={() => go((destination.current ?? current.current) - 1)}>
            <ArrowLeft size={19} aria-hidden="true" />
          </button>
          <button type="button" disabled={active === count - 1} aria-label="下一个项目" onClick={() => go((destination.current ?? current.current) + 1)}>
            <ArrowRight size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
