import { useEffect, useRef } from "react";

const FINE_MOTION = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/** The near wall, distant horizon and exhibit share a damped viewpoint. The loupe samples the actual artwork. */
export function useGalleryOptics() {
  const room = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const surface = room.current;
    if (!surface) return;
    const media = window.matchMedia(FINE_MOTION);
    let frame = 0;
    let lastFrame = 0;
    let eyeX = 0, eyeY = 0, targetX = 0, targetY = 0;
    let pointerX = 0, pointerY = 0, lensX = 0, lensY = 0;
    let art: HTMLElement | null = null;
    let startingLens = false;

    function dismissLens() {
      art?.removeAttribute("data-inspecting");
      art = null;
    }

    function paint(now: number) {
      frame = 0;
      if (!surface || !media.matches) return;
      const dt = lastFrame ? Math.min(now - lastFrame, 60) : 16;
      lastFrame = now;
      const bounds = art?.getBoundingClientRect();
      const localX = art && bounds ? (pointerX - bounds.left) * art.clientWidth / (bounds.width || 1) : 0;
      const localY = art && bounds ? (pointerY - bounds.top) * art.clientHeight / (bounds.height || 1) : 0;
      const cameraBlend = 1 - Math.exp(-dt / 108);
      eyeX += (targetX - eyeX) * cameraBlend;
      eyeY += (targetY - eyeY) * cameraBlend;
      const moving = Math.max(Math.abs(targetX - eyeX), Math.abs(targetY - eyeY)) > .001;
      if (!moving) { eyeX = targetX; eyeY = targetY; }
      surface.style.setProperty("--eye-x", eyeX.toFixed(4));
      surface.style.setProperty("--eye-y", eyeY.toFixed(4));

      let movingLens = false;
      if (art) {
        const lensBlend = startingLens ? 1 : 1 - Math.exp(-dt / 32);
        lensX += (localX - lensX) * lensBlend;
        lensY += (localY - lensY) * lensBlend;
        startingLens = false;
        art.style.setProperty("--lens-x", `${lensX.toFixed(2)}px`);
        art.style.setProperty("--lens-y", `${lensY.toFixed(2)}px`);
        art.setAttribute("data-inspecting", "");
        movingLens = Math.abs(localX - lensX) + Math.abs(localY - lensY) > .2;
      }
      if (moving || movingLens) frame = requestAnimationFrame(paint);
      else lastFrame = 0;
    }

    function schedule() { if (!frame && media.matches) frame = requestAnimationFrame(paint); }
    function move(event: PointerEvent) {
      if (!media.matches || event.pointerType !== "mouse" || event.buttons) return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      targetX = Math.max(-1, Math.min(1, 2 * pointerX / window.innerWidth - 1));
      targetY = Math.max(-1, Math.min(1, 2 * pointerY / window.innerHeight - 1));
      const next = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-loupe]") : null;
      if (art !== next) { dismissLens(); art = next; startingLens = true; }
      schedule();
    }
    function center() { dismissLens(); targetX = 0; targetY = 0; schedule(); }
    function reset() {
      dismissLens();
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      eyeX = eyeY = targetX = targetY = 0;
      surface?.style.removeProperty("--eye-x");
      surface?.style.removeProperty("--eye-y");
    }
    surface.addEventListener("pointermove", move, { passive: true });
    surface.addEventListener("pointerleave", center);
    surface.addEventListener("pointerdown", dismissLens);
    surface.addEventListener("scroll", dismissLens, { capture: true, passive: true });
    window.addEventListener("blur", reset);
    media.addEventListener("change", reset);
    return () => {
      reset();
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerleave", center);
      surface.removeEventListener("pointerdown", dismissLens);
      surface.removeEventListener("scroll", dismissLens, true);
      window.removeEventListener("blur", reset);
      media.removeEventListener("change", reset);
    };
  }, []);

  return room;
}
