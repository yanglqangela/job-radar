import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, List, X } from "lucide-react";
import { SiteHeader } from "../components/portfolio/SiteHeader";
import { ProjectDeck } from "../components/portfolio/ProjectDeck";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useGalleryOptics } from "../hooks/useGalleryOptics";
import { studyFor } from "../lib/exhibits";
import { casePath } from "../lib/galleryNavigation";
import { assetUrl, cssAssetUrl, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData, PortfolioProject } from "../types.portfolio";
import "../orbital-gallery.css";
import { ProjectIndex } from "../components/portfolio/WorkHome";

function ProjectDirectory({ projects, category, categories, setFilter }: {
  projects: PortfolioProject[]; category: string; categories: string[]; setFilter: (value: string) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const open = params.get("view") === "directory";
  const selected = params.get("project");
  const current = projects.find((project) => project.slug === selected) ?? projects[0];

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (!open) {
      if (panel.open) panel.close();
      return;
    }
    if (!panel.open) panel.showModal();
    if (selected && selected === current?.slug) {
      const link = panel.querySelector<HTMLAnchorElement>("a[aria-current]");
      link?.focus({ preventScroll: true });
      link?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [open, selected, current]);

  function openDirectory() {
    const query = new URLSearchParams(params);
    query.set("view", "directory");
    setParams(query, { preventScrollReset: true, state: { fromGallery: true } });
  }

  function closeDirectory() {
    // Only pop a history entry created by the gallery trigger. Shared links close in place.
    if (state?.fromGallery) return navigate(-1);
    const query = new URLSearchParams(params);
    query.set("view", "gallery");
    setParams(query, { replace: true, preventScrollReset: true });
  }

  function rememberProject(event: MouseEvent<HTMLAnchorElement>, slug: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (slug === selected) return;
    // Preserve the selected row in this directory entry before Link pushes the case.
    const query = new URLSearchParams(params);
    query.set("project", slug);
    setParams(query, { replace: true, preventScrollReset: true });
  }

  return (
    <>
      <button ref={trigger} type="button" className="gallery-directory-trigger" aria-haspopup="dialog"
        onClick={openDirectory}>
        <List size={17} aria-hidden="true" />
        项目目录
      </button>
      <dialog ref={dialog} className="gallery-directory" aria-labelledby="gallery-directory-title"
        onClick={(event) => { if (event.target === event.currentTarget) closeDirectory(); }}
        onCancel={(event) => { event.preventDefault(); closeDirectory(); }}
        onClose={() => { if (!dialog.current?.open) trigger.current?.focus({ preventScroll: true }); }}>
        <div className="gallery-directory-head">
          <h2 id="gallery-directory-title" className="shrink-0">项目目录</h2>
          <span className="flex min-w-0 items-center gap-2">
            <select aria-label="筛选目录项目类别" value={category} onChange={(event) => setFilter(event.target.value)}
              className="min-h-10 min-w-0 truncate border-b border-[#e1c39266] bg-transparent [color-scheme:dark]">
              {["", ...categories].map((value) => <option key={value} value={value}>{value || "全部项目"}</option>)}
            </select>
            <span className="shrink-0" aria-live="polite">{projects.length} 项</span>
          </span>
          <button type="button" className="shrink-0" onClick={closeDirectory} aria-label="关闭项目目录"><X size={20} aria-hidden="true" /></button>
        </div>
        <ol key={category}>
          {projects.map((project, index) => {
            const thumb = studyFor(project, true) || project.cover;
            return <li key={project.slug}>
              <Link to={`${casePath(project.slug, category)}${category ? "&" : "?"}view=directory`}
                aria-current={project === current ? "true" : undefined}
                onClick={(event) => rememberProject(event, project.slug)}>
                <span className="gallery-directory-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="gallery-directory-art" aria-hidden="true">
                  {thumb && <img src={assetUrl(thumb)} alt="" loading="lazy" />}
                </span>
                <span className="gallery-directory-name">{project.name}</span>
                <span className="gallery-directory-info">
                  <span>{project.implementation || project.pitch}</span>
                  {!!project.stack.length && <span className="gallery-directory-stack">{project.stack.slice(0, 3).join(" · ")}</span>}
                </span>
                <ArrowUpRight className="directory-link-arrow" size={18} aria-hidden="true" />
              </Link>
            </li>;
          })}
        </ol>
      </dialog>
    </>
  );
}

function GalleryRoom({ data }: { data: PortfolioData }) {
  const room = useGalleryOptics();
  const [params, setParams] = useSearchParams();
  const categories = Array.from(new Set(data.projects.flatMap((project) => project.category ? [project.category] : [])));
  const category = params.get("category") || "";
  const filter = categories.includes(category) ? category : "";
  function setFilter(value: string) {
    if (value === filter) return;
    const query = new URLSearchParams(params);
    query.delete("project");
    if (!query.has("view")) query.set("view", "gallery");
    if (value) query.set("category", value);
    else query.delete("category");
    setParams(query, { replace: true, preventScrollReset: true });
  }
  const projects = useMemo(() => filter ? data.projects.filter((project) => project.category === filter) : data.projects,
    [filter, data.projects]);
  const moveRoom = useCallback((progress: number) => {
    room.current?.style.setProperty("--tour", progress.toFixed(4));
  }, [room]);
  const architecture = assetUrl("assets/gallery/atrium.webp");
  if (params.get("project") === "job-radar") {
    const query = new URLSearchParams(params);
    query.set("project", "lq-agent");
    if (!projects.some((project) => project.slug === "lq-agent")) query.delete("category");
    return <Navigate replace to={{ search: query.toString() }} />;
  }

  return (
    <div className="museum-gallery" ref={room}>
      <div className="gallery-room" aria-hidden="true">
        <img className="gallery-horizon" src={architecture} alt="" />
        <img className="gallery-masonry" src={architecture} alt="" fetchpriority="high"
          style={{ maskImage: cssAssetUrl("assets/gallery/oculus-mask.png") }} />
        <div className="gallery-room-shade" />
      </div>
      <SiteHeader identity={data.identity} contact={data.contact} />
      <main>
        <div className="gallery-catalog gallery-width">
          <h1>项目展厅</h1>
          <ProjectDirectory projects={projects} category={filter} categories={categories} setFilter={setFilter} />
          <div className="gallery-filters" role="group" aria-label="项目筛选">
            {["", ...categories].map((category) => (
              <button key={category} type="button" aria-pressed={filter === category}
                onClick={() => setFilter(category)}>{category || "全部项目"}
                <sup>{category ? data.projects.filter(item => item.category === category).length : data.projects.length}</sup>
              </button>
            ))}
          </div>
          <label className="gallery-filter-select">
            <span className="sr-only">筛选项目类别</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              {["", ...categories].map((category) => <option key={category} value={category}>{category || "全部项目"}</option>)}
            </select>
          </label>
        </div>
        <ProjectDeck key={filter} projects={projects} category={filter} onTravel={moveRoom} />
      </main>
    </div>
  );
}

export function ProjectsPage({ openSource = false }: { openSource?: boolean }) {
  const [params] = useSearchParams();
  const gallery = !openSource && (params.has("project") || ["gallery", "directory"].includes(params.get("view") || ""));
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const pageTitle = openSource ? "开源贡献" : gallery ? "项目展厅" : "项目";
  useDocumentTitle(data ? `${pageTitle} · ${data.identity.name}` : pageTitle);

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  if (data) return gallery ? <GalleryRoom data={data} /> : <ProjectIndex data={data} openSource={openSource} />;
  return (
    <main className="gallery-state">
      <p role="status">{loading ? "正在读取项目…" : "暂时无法读取项目。"}</p>
      {!loading && <Link to="/">返回首页 →</Link>}
    </main>
  );
}
