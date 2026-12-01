import { useEffect, useRef, useState } from "react";
import { assetUrl } from "../../lib/portfolio";
import type { PortfolioScreenshot } from "../../types.portfolio";

export function ProjectGallery({ name, shots }: { name: string; shots: PortfolioScreenshot[] }) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const shot = shots[selected];

  useEffect(() => {
    if (!expanded || !dialog.current) return;
    dialog.current.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [expanded]);

  if (!shot) return null;
  const describe = (index: number) => shots[index].alt || `${name} 截图 ${index + 1}`;
  function controls() {
    return <div className="case-photo-pager" aria-label="截图切换">
      <button type="button" disabled={selected === 0} onClick={() => setSelected(selected - 1)} aria-label="上一张截图">←</button>
      <span aria-live="polite">{selected + 1} / {shots.length}</span>
      <button type="button" disabled={selected === shots.length - 1} onClick={() => setSelected(selected + 1)} aria-label="下一张截图">→</button>
    </div>;
  }

  return (
    <div className="case-gallery">
      <figure>
        <button type="button" ref={trigger} className="case-photo" data-illuminate
          aria-label={`放大查看：${describe(selected)}`} onClick={() => setExpanded(true)}>
          <img key={shot.src} src={assetUrl(shot.src)} alt={describe(selected)} loading="lazy" decoding="async" />
          <span aria-hidden="true">放大 ↗</span>
        </button>
        <figcaption aria-live="polite">{shot.caption || describe(selected)}</figcaption>
      </figure>
      {shots.length > 1 && <div className="case-gallery-foot">
        <div className="case-thumbs" role="group" aria-label="选择界面截图">
          {shots.map((item, index) => <button type="button" key={`${item.src}-${index}`} aria-label={`查看：${describe(index)}`}
            aria-pressed={selected === index} onClick={() => setSelected(index)}>
            <img src={assetUrl(item.src)} alt="" loading="lazy" />
          </button>)}
        </div>
        {controls()}
      </div>}

      {expanded && <dialog ref={dialog} className="case-lightbox" aria-label={`${name}截图浏览器`}
        onClose={() => { setExpanded(false); trigger.current?.focus({ preventScroll: true }); }}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") { event.preventDefault(); setSelected(Math.max(0, selected - 1)); }
          if (event.key === "ArrowRight") { event.preventDefault(); setSelected(Math.min(shots.length - 1, selected + 1)); }
        }}>
        <div className="case-lightbox-content">
          <div className="case-lightbox-bar"><strong>{describe(selected)}</strong>
            <div><a href={assetUrl(shot.src)} target="_blank" rel="noreferrer">打开原图 ↗</a>
              <button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="关闭大图">关闭 ×</button></div>
          </div>
          <img src={assetUrl(shot.src)} alt={describe(selected)} />
          <div className="case-lightbox-foot"><p aria-live="polite">{shot.caption || describe(selected)}</p>{shots.length > 1 && controls()}</div>
        </div>
      </dialog>}
    </div>
  );
}
