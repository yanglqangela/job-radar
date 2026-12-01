import type { PortfolioData } from "../../types.portfolio";
import { Link } from "react-router-dom";
import { SectionShell } from "./SectionShell";

export function SkillsSection({ data }: { data: PortfolioData }) {
  const { skills } = data;
  const projectNames = new Map(data.projects.map((project) => [project.slug, project.name]));

  return (
    <SectionShell
      id="skills"
      title={skills.title}
    >
      <div className="pf-skills">
        {skills.groups.map((group) => (
          <div key={group.name} className="pf-skill-row" data-illuminate>
            <h3 className="pf-skill-group">
              {group.name}
              {group.nameEn && <span className="pf-skill-group-en">{group.nameEn}</span>}
            </h3>

            <div className="pf-skill-items">
              {group.items.map((item) =>
                item.evidence && projectNames.has(item.evidence) ? (
                  <Link
                    key={item.name}
                    to={`/project/${item.evidence}`}
                    className="pf-skill-link"
                    title={`查看案例 · ${projectNames.get(item.evidence)}`}
                  >
                    {item.name} <span aria-hidden="true">↗</span>
                  </Link>
                ) : (
                  <span key={item.name}>{item.name}</span>
                ),
              )}
            </div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
