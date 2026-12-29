import { useLayoutEffect, useRef, type RefObject } from "react";

type Travel = (index: number, offset?: number) => number;

/** A scroll position selects one stop. Direct navigation skips intermediate stops. */
export function useJourneyMotion(
  route: RefObject<HTMLDivElement>, stage: RefObject<HTMLDivElement>,
  end: number, initial: number, setStation: (index: number) => void,
) {
  const travel = useRef<Travel>((index) => index);

  useLayoutEffect(() => {
    const container = route.current;
    const viewport = stage.current;
    if (!container || !viewport) return;

    let frame = 0;
    let selected = initial;
    const distance = () => Math.max(1, container.offsetHeight - viewport.offsetHeight);
    const clamp = (index: number) => Math.min(end, Math.max(0, index));
    function select(next: number) {
      if (selected === next) return;
      selected = next;
      setStation(next);
    }

    const measure = () => {
      frame = 0;
      select(clamp(Math.round(-container.getBoundingClientRect().top / distance() * end)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    travel.current = (index, offset = 0) => {
      const dest = clamp(offset ? selected + offset : index);
      const top = window.scrollY + container.getBoundingClientRect().top + distance() * dest / end;
      window.scrollTo({ top, behavior: "instant" });
      select(dest);
      return dest;
    };

    // Restore the exact chapter after the asynchronous portfolio data arrives.
    if (initial) travel.current(initial);
    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(container);
    resize.observe(viewport);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [route, stage, end, initial, setStation]);

  return (index: number, offset?: number) => travel.current(index, offset);
}
