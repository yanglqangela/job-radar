import { Link } from "react-router-dom";
import { studyFor } from "../../lib/exhibits";
import { assetUrl } from "../../lib/portfolio";
import type { PortfolioProject } from "../../types.portfolio";
import "../../exhibit-portal.css";

export function ExhibitPortal({ projects }: { projects: PortfolioProject[] }) {
  const projectCount = projects.length;
  return (
    <Link className="museum-entrance" to="/projects"
      aria-label={`进入项目展厅，浏览 ${projectCount} 个项目`}>
      <div className="museum-entrance-halo" aria-hidden="true" />
      <div className="museum-entrance-model" aria-hidden="true">
        <div className="museum-entrance-building">
          <div className="museum-entrance-set">
            <img className="museum-entrance-architecture"
              src={assetUrl("assets/project-gallery-background.png")} alt="" decoding="async" />
            {projects.slice(0, 3).map((project, index) => {
              const study = studyFor(project, true);
              const image = study || project.cover;
              return (
                <span key={project.slug} className="museum-entrance-case" data-place={index}>
                  {image && <img src={assetUrl(image)} alt="" decoding="async" data-object={!!study}
                    onError={({ currentTarget }) => {
                      if (currentTarget.dataset.object === "true" && project.cover) {
                        currentTarget.dataset.object = "false";
                        currentTarget.src = assetUrl(project.cover);
                      } else currentTarget.hidden = true;
                    }} />}
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <div className="museum-entrance-plaque">
        <span>进入项目展厅</span>
        <small>{projectCount} 个项目</small>
        <i aria-hidden="true">↗</i>
      </div>
    </Link>
  );
}
