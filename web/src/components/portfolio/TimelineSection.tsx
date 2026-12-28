import type { PortfolioData } from "../../types.portfolio";
import { SectionShell } from "./SectionShell";

export function TimelineSection({ data }: { data: PortfolioData }) {
  const { timeline } = data;

  return (
    <SectionShell
      id="experience"
      title={timeline.title}
    >
      <ol className="pf-timeline">
        {timeline.items.map((item, index) => {
          const tags = (item.tags || []).filter((tag) => !item.role?.includes(tag));
          return (
            <li key={`${item.org}-${item.role}-${item.period}-${index}`} className="pf-entry" data-illuminate>
              <div className="pf-entry-date">
                <span className="pf-entry-kind">
                  {item.kind === "work" ? "工作" : "教育"}
                </span>
                <span className="pf-entry-period">{item.period}</span>
              </div>

              <div>
                <h3 className="pf-entry-org">{item.org}</h3>
                <p className="pf-entry-role">
                  {[item.role, item.location].filter(Boolean).join(" · ")}
                </p>

                {item.bullets.length > 0 && (
                  <ul className="pf-bullets">
                    {item.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}

                {tags.length > 0 && <p className="pf-entry-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {timeline.compactItems.length > 0 && (
        <div className="pf-awards">
          <p className="pf-label">奖项与证书</p>
          <div className="pf-award-grid">
            {timeline.compactItems.map((item) => (
              <div key={`${item.kind}-${item.title}`}>
                <p className="pf-award-title">{item.title}</p>
                {item.meta && <p className="pf-award-meta">{item.meta}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionShell>
  );
}
