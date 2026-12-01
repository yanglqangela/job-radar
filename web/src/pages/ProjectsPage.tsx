import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProjectDeck } from "../components/portfolio/ProjectDeck";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useGalleryOptics } from "../hooks/useGalleryOptics";
import { assetUrl, cssAssetUrl, loadPortfolio } from "../lib/portfolio";
import type { PortfolioData } from "../types.portfolio";
import "../orbital-gallery.css";

function GalleryRoom({ data }: { data: PortfolioData }) {
  const room = useGalleryOptics();
  const [filter, setFilter] = useState("");
  const categories = Array.from(new Set(data.projects.flatMap((project) => project.category ? [project.category] : [])));
  const projects = filter ? data.projects.filter((project) => project.category === filter) : data.projects;
  const moveRoom = useCallback((progress: number) => {
    room.current?.style.setProperty("--tour", progress.toFixed(4));
  }, [room]);
  const architecture = assetUrl("assets/gallery/atrium.webp");

  return (
    <div className="museum-gallery" ref={room}>
      <div className="gallery-room" aria-hidden="true">
        <img className="gallery-horizon" src={architecture} alt="" />
        <img className="gallery-masonry" src={architecture} alt="" fetchPriority="high"
          style={{ maskImage: cssAssetUrl("assets/gallery/oculus-mask.png") }} />
        <div className="gallery-room-shade" />
      </div>
      <header className="gallery-mast gallery-width">
        <Link className="gallery-signature" to="/"><i aria-hidden="true" />{data.identity.name}</Link>
        <nav aria-label="展厅导航">
          <Link to="/practices">工程实践</Link>
          <Link to="/"><span aria-hidden="true">←</span> 返回首页</Link>
        </nav>
      </header>
      <main>
        <div className="gallery-catalog gallery-width">
          <h1>项目展厅</h1>
          <div className="gallery-filters" role="group" aria-label="项目筛选">
            {["", ...categories].map((category) => (
              <button key={category} type="button" aria-pressed={filter === category}
                onClick={() => setFilter(category)}>{category || "全部项目"}</button>
            ))}
          </div>
          <label className="gallery-filter-select">
            <span className="sr-only">筛选项目类别</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              {["", ...categories].map((category) => <option key={category} value={category}>{category || "全部项目"}</option>)}
            </select>
          </label>
        </div>
        <ProjectDeck key={filter} projects={projects} onTravel={moveRoom} />
      </main>
    </div>
  );
}

export function ProjectsPage() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  useDocumentTitle(data ? `项目展厅 · ${data.identity.name}` : "项目展厅");

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    loadPortfolio().then((portfolio) => {
      if (active) { setData(portfolio); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  if (data) return <GalleryRoom data={data} />;
  return (
    <main className="gallery-state">
      <p role="status">{loading ? "正在读取项目展厅…" : "暂时无法读取项目展厅。"}</p>
      {!loading && <Link to="/">返回首页 →</Link>}
    </main>
  );
}
