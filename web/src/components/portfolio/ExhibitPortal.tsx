import type { Dispatch, SetStateAction } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { galleryPath } from "../../lib/galleryNavigation";
import { exhibitTitle, studyFor } from "../../lib/exhibits";
import { assetUrl } from "../../lib/portfolio";
import { useSwipe } from "../../hooks/useSwipe";
import type { PortfolioProject } from "../../types.portfolio";
import "../../exhibit-portal.css";

export function ExhibitPortal({ projects, index, select }: {
  projects: PortfolioProject[];
  index: number;
  select: Dispatch<SetStateAction<number>>;
}) {
  const total = projects.length;
  function move(delta: number) {
    select(current => (current + total + delta) % total);
  }
  const swipe = useSwipe(move, total > 1);
  const current = projects[index] ?? projects[0];
  if (!current) return <Link className="museum-entrance" to="/projects?view=gallery">进入项目展厅</Link>;
  const [title, subtitle] = exhibitTitle(current);
  const summary = current.implementation?.trim() || subtitle;
  const study = studyFor(current);
  const image = study || current.cover;
  return (
    <div className="portal-stage" role="region" aria-label="项目展示台" aria-roledescription="轮播"
      onKeyDown={event => {
        if (total < 2 || !["ArrowRight", "ArrowLeft"].includes(event.key)) return;
        event.preventDefault();
        move(event.key === "ArrowRight" ? 1 : -1);
      }}>
      <Link className="museum-entrance" to={galleryPath(current.slug)}
        aria-label={`进入项目展厅，从${title}开始浏览`} {...swipe}>
        <div className="portal-showpiece" aria-hidden="true">
          <span className="portal-beam" key={`beam-${current.slug}`} />
          <img className="exhibit-base" src={assetUrl("assets/gallery/turntable.webp")} alt="" draggable={false} />
          <span className="portal-exhibit" key={current.slug} data-object={!!study}>
            {image ? <img src={assetUrl(image)} alt="" draggable={false} decoding="async" /> : <span>{title}</span>}
          </span>
        </div>
        <div className="portal-caption">
          <div className="portal-label" aria-live="polite" aria-atomic="true">
            <span>{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</span>
            <strong>{title}</strong>
            {summary && <p>{summary}</p>}
          </div>
          <span className="portal-invite">进入项目展厅 <ArrowUpRight size={18} aria-hidden="true" /></span>
        </div>
      </Link>
      {total > 1 && <>
        <button className="portal-prev" type="button" aria-label="展示上一个项目" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
        <button className="portal-next" type="button" aria-label="展示下一个项目" onClick={() => move(1)}><ArrowRight size={19} /></button>
      </>}
    </div>
  );
}
