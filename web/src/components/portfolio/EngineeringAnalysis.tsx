import { Fragment, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { engineeringTracks, type EngineeringNote } from "../../types.portfolio";

export function pointSearch(params: URLSearchParams, note: EngineeringNote, index: number) {
  const query = new URLSearchParams(params);
  query.set("section", "engineering");
  query.set("track", engineeringTracks.find(item => item.label === note.track)?.id ?? "backend");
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

export function EngineeringAnalysis({ notes }: { notes: EngineeringNote[] }) {
  const [params] = useSearchParams();
  const groups = engineeringTracks.map(track => ({
    ...track, items: notes.map((note, index) => ({ note, index })).filter(item => item.note.track === track.label),
  })).filter(group => group.items.length).sort((a, b) => a.items[0].index - b.items[0].index);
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
                  {note.summary && <p>{note.summary}</p>}
                  <dl>
                    <div><dt>实现机制</dt><dd>{note.mechanism}</dd></div>
                    <div><dt>设计取舍</dt><dd>{note.tradeoff}</dd></div>
                    <div><dt>验证依据</dt><dd>
                      {!!note.comparison?.length && <table className="engineering-comparison" aria-label={note.title + "的前后对比"}>
                        <thead><tr><th scope="col">指标</th><th scope="col">改动前</th><th scope="col">改动后</th></tr></thead>
                        <tbody>{note.comparison.map(({ metric, before, after }, i) =>
                          <tr key={i}><th scope="row">{metric}</th><td>{before}</td><td>{after}</td></tr>)}</tbody>
                      </table>}
                      {note.evidence}
                    </dd></div>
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
