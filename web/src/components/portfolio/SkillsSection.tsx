import type { PortfolioData } from "../../types.portfolio";
import { Link } from "react-router-dom";
import { SectionShell } from "./SectionShell";

function evidencePath(slug: string, group: string, skill: string) {
  const path = `/project/${encodeURIComponent(slug)}`;
  if (slug === "lq-agent") {
    const points: Record<string, number> = {
      "并发抓取与跨批去重": 1, "会话隔离与任务复用": 2, "Java / Spring Boot": 2,
      "Python / FastAPI": 2, "PostgreSQL": 2, "表单字段匹配与校验": 3,
      "多阶段降级": 4, "RAG / BM25 检索": 5,
    };
    if (points[skill]) return path + "?section=engineering&point=" + points[skill];
    if (["GitHub Actions", "React / TypeScript", "Tailwind CSS", "Vite"].includes(skill))
      return path + "?section=architecture&system=radar";
  }
  if (skill === "订单幂等与事务") return path + "?section=engineering&point=3";
  if (group === "Agent 开发") return path + "?section=engineering&track=agent";
  if (group === "后端开发") return path + "?section=engineering&track=backend";
  if (slug === "dosh-global" && skill === "CMS / 后台系统") return path + "?section=backend";
  if (skill === "Docker") return path + "?section=architecture";
  return path;
}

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
                    to={evidencePath(item.evidence, group.name, item.name)}
                    className="pf-skill-link"
                    aria-label={`${item.name}，查看项目 ${projectNames.get(item.evidence)}`}
                    title={`查看案例 · ${projectNames.get(item.evidence)}`}
                  >
                    {item.name} <span aria-hidden="true">→</span>
                  </Link>
                ) : (
                  <span key={item.name}>{item.name}</span>
                ),
              )}
            </div>
          </div>
        ))}
      </div>
      <Link className="profile-action" to="/skills">浏览我的 Agent Skill 展厅 <span aria-hidden="true">↗</span></Link>
    </SectionShell>
  );
}
