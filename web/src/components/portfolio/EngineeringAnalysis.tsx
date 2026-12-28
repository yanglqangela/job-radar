import { Fragment, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import type { EngineeringNote } from "../../types.portfolio";

const tracks = [
  { id: "backend", label: "后端开发" },
  { id: "agent", label: "Agent 开发" },
] as const;

export function pointSearch(params: URLSearchParams, note: EngineeringNote, index: number) {
  const query = new URLSearchParams(params);
  query.set("section", "engineering");
  query.set("track", note.track === "Agent 开发" ? "agent" : "backend");
  query.set("point", String(index + 1));
  return { search: query.toString() };
}

export function EngineeringOverview({ notes }: { notes: EngineeringNote[] }) {
  const [params] = useSearchParams();
  return (
    <nav className="case-topics" aria-label="技术要点">
      <h3>技术要点</h3>
      {notes.map((note, index) => (
        <Link key={note.title} to={pointSearch(params, note, index)} preventScrollReset>
          {note.title}<ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}

export function EngineeringAnalysis({ notes, contribution }: { notes: EngineeringNote[]; contribution?: string }) {
  const [params] = useSearchParams();
  const groups = tracks.map(track => ({
    ...track, items: notes.map((note, index) => ({ note, index })).filter(item => item.note.track === track.label),
  })).filter(group => group.items.length);
  const currentGroup = groups.find(group => group.id === params.get("track")) ?? groups[0];
  if (!currentGroup) return null;
  // Point numbers belong to the original project, even when grouped by discipline.
  const point = Number(params.get("point")) - 1;
  const selected = notes[point] ? point : currentGroup.items[0].index;

  return (
    <div className="engineering-layout" style={{ "--rows": groups.length + notes.length } as CSSProperties}>
      {groups.map(({ id, label, items }) => (
        <Fragment key={id}>
          <h2 className="engineering-track">{label}</h2>
          {items.map(({ note, index }) => (
            <Fragment key={note.title}>
              <Link className="engineering-topic" id={`topic-${index + 1}`}
                aria-current={selected === index ? "true" : undefined}
                to={pointSearch(params, note, index)} preventScrollReset>
                {note.title}<ChevronRight size={17} aria-hidden="true" />
              </Link>
              {index === selected && (
                <article className="engineering-detail" id={`case-point-${index + 1}`} tabIndex={-1}
                  aria-labelledby={`topic-${index + 1}`}>
                  <h3 data-topic={!note.question || undefined}>{note.question || note.title}</h3>
                  {contribution && <div className="engineering-credit">我的分工<span>{contribution}</span></div>}
                  {note.summary && <p>{note.summary}</p>}
                  <dl>
                    <div><dt>实现机制</dt><dd>{note.mechanism}</dd></div>
                    <div><dt>设计取舍</dt><dd>{note.tradeoff}</dd></div>
                    <div><dt>验证依据</dt><dd>{note.evidence}</dd></div>
                  </dl>
                </article>
              )}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </div>
  );
}
