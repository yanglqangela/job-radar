import { Link } from "react-router-dom";
import { assetUrl } from "../../lib/portfolio";
import type { PortfolioProject } from "../../types.portfolio";
import "../../exhibit-portal.css";

type PortalProps = {
  projectCount: number;
  projects?: Pick<PortfolioProject, "slug" | "name" | "cover">[];
};

export function ExhibitPortal({ projectCount, projects = [] }: PortalProps) {
  return (
    <Link className="museum-entrance" to="/projects"
      aria-label={`进入项目展厅，浏览 ${projectCount} 个项目`}>
      <div className="museum-entrance-halo" aria-hidden="true" />
      <div className="museum-entrance-model" aria-hidden="true">
        <div className="museum-entrance-building">
          <div className="museum-entrance-set">
            <img className="museum-entrance-architecture"
              src={assetUrl("assets/project-gallery-background.png")} alt="" decoding="async" />
            {projects.slice(0, 3).map((project, index) => (
              <span key={project.slug} className="museum-entrance-case" data-place={index}>
                {project.cover && <img src={assetUrl(project.cover)} alt="" decoding="async"
                  onError={(event) => { event.currentTarget.hidden = true; }} />}
              </span>
            ))}
          </div>
        </div>
        <div className="museum-entrance-step museum-entrance-step-far" />
        <div className="museum-entrance-step museum-entrance-step-near" />
        <div className="museum-entrance-walkway" />
      </div>
      <div className="museum-entrance-plaque">
        <span>进入项目展厅</span>
        <small>{projectCount} 个项目</small>
        <i aria-hidden="true">↗</i>
      </div>
    </Link>
  );
}
