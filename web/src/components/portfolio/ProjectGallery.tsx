import { useEffect, useRef, useState } from "react";
import { assetUrl } from "../../lib/portfolio";
import { useSwipe } from "../../hooks/useSwipe";
import type { PortfolioScreenshot } from "../../types.portfolio";

export function ProjectGallery({ name, shots, portrait = false }: {
  name: string; shots: PortfolioScreenshot[]; portrait?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [original, setOriginal] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const shot = shots[selected];
  const swipe = useSwipe(delta => select(selected + delta), shots.length > 1 && !original);
  const thumbnails = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = thumbnails.current;
    const el = strip?.children[selected] as HTMLElement | undefined;
    if (!strip || !el || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft += el.getBoundingClientRect().left - strip.getBoundingClientRect().left
      - (strip.clientWidth - el.offsetWidth) / 2;
  }, [selected]);

  useEffect(() => {
    if (!expanded || !dialog.current) return;
    dialog.current.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [expanded]);

  function select(index: number) {
    setOriginal(false);
    setSelected(Math.min(shots.length - 1, Math.max(0, index)));
  }

  if (!shot) return null;
  const describe = (index: number) => shots[index].alt || `${name} 截图 ${index + 1}`;
  function controls() {
    return <div className="case-photo-pager" aria-label="截图切换">
      <button type="button" disabled={selected === 0} onClick={() => select(selected - 1)} aria-label="上一张截图">←</button>
      <span aria-live="polite">{selected + 1} / {shots.length}</span>
      <button type="button" disabled={selected === shots.length - 1} onClick={() => select(selected + 1)} aria-label="下一张截图">→</button>
    </div>;
  }

  return (
    <div className={portrait ? "case-phone-gallery" : "case-gallery"}>
      {portrait ? shots.map((item, index) => (
        <figure key={item.src}>
          <button type="button" aria-label={`放大查看：${describe(index)}`}
            onClick={event => { trigger.current = event.currentTarget; select(index); setExpanded(true); }}>
            <img src={assetUrl(item.src)} alt={describe(index)} />
          </button>
          <figcaption><strong>{describe(index)}</strong>{item.caption}</figcaption>
        </figure>
      )) : <>
      <figure>
        <button type="button" ref={trigger} className="case-photo" data-illuminate {...swipe}
          aria-label={`放大查看：${describe(selected)}`} onClick={() => setExpanded(true)}>
          <img key={shot.src} src={assetUrl(shot.src)} alt={describe(selected)} loading="lazy" decoding="async" />
          <span aria-hidden="true">放大 ↗</span>
        </button>
        <figcaption aria-live="polite">{shot.caption || describe(selected)}</figcaption>
      </figure>
      {shots.length > 1 && <div className="case-gallery-foot">
        <div ref={thumbnails} className="case-thumbs" role="group" aria-label="选择界面截图">
          {shots.map((item, index) => <button type="button" key={`${item.src}-${index}`} aria-label={`查看：${describe(index)}`}
            aria-pressed={selected === index} onClick={() => select(index)}>
            <img src={assetUrl(item.src)} alt="" loading="lazy" />
          </button>)}
        </div>
        {controls()}
      </div>}
      </>}

      {expanded && <dialog ref={dialog} className="case-lightbox" aria-label={`${name}截图浏览器`}
        onClose={() => { setExpanded(false); setOriginal(false); trigger.current?.focus({ preventScroll: true }); }}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onKeyDown={(event) => {
          if (original && event.target === event.currentTarget.querySelector(".case-lightbox-stage")) return;
          if (event.key === "ArrowLeft") { event.preventDefault(); select(selected - 1); }
          if (event.key === "ArrowRight") { event.preventDefault(); select(selected + 1); }
        }}>
        <div className="case-lightbox-content">
          <div className="case-lightbox-bar"><strong>{describe(selected)}</strong>
            <div><button type="button" aria-pressed={original} onClick={() => setOriginal(!original)}>{original ? "适合窗口" : "原始尺寸"}</button>
              <a href={assetUrl(shot.src)} target="_blank" rel="noreferrer">打开原图 ↗</a>
              <button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="关闭大图">关闭 ×</button></div>
          </div>
          <div className="case-lightbox-stage" key={shot.src} data-original={original} tabIndex={original ? 0 : -1} {...swipe}>
            <img src={assetUrl(shot.src)} alt={describe(selected)} />
          </div>
          <div className="case-lightbox-foot"><p aria-live="polite">{shot.caption || describe(selected)}</p>{shots.length > 1 && controls()}</div>
        </div>
      </dialog>}
    </div>
  );
}
