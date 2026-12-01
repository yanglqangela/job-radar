import { useEffect } from "react";

/** Track only the illuminated panel under a fine pointer. The panel's CSS paints the light. */
export function SurfaceLight() {
  useEffect(() => {
    const preference = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let active: HTMLElement | null = null;
    let frame = 0;
    let x = 0;
    let y = 0;

    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      active?.removeAttribute("data-lit");
      active = null;
    }
    function paint() {
      frame = 0;
      if (!active) return;
      const rect = active.getBoundingClientRect();
      active.style.setProperty("--light-x", `${x - rect.left}px`);
      active.style.setProperty("--light-y", `${y - rect.top}px`);
      if (active.hasAttribute("data-tilt") && rect.width && rect.height) {
        active.style.setProperty("--tilt-x", `${(.5 - (y - rect.top) / rect.height) * 4}deg`);
        active.style.setProperty("--tilt-y", `${((x - rect.left) / rect.width - .5) * 5}deg`);
      }
      active.setAttribute("data-lit", "");
    }
    function move(event: PointerEvent) {
      if (!preference.matches || event.pointerType !== "mouse") return;
      const panel = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-illuminate]") : null;
      if (panel !== active) { clear(); active = panel; }
      if (!active) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", clear);
    window.addEventListener("blur", clear);
    window.addEventListener("scroll", clear, { passive: true, capture: true });
    preference.addEventListener("change", clear);
    return () => {
      clear();
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", clear);
      window.removeEventListener("blur", clear);
      window.removeEventListener("scroll", clear, true);
      preference.removeEventListener("change", clear);
    };
  }, []);
  return null;
}
