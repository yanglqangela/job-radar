import { useLayoutEffect, useRef, type RefObject } from "react";
import { createGait } from "../lib/journeyGait";
import { createJourneyActor } from "../lib/journeyActor";

type Pan = { from: number; to: number; start: number; duration: number; station: number; switchAt: number };
type Travel = (index: number, offset?: number) => number;

const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));

export function useJourneyMotion(
  route: RefObject<HTMLDivElement>, stage: RefObject<HTMLDivElement>, canvas: RefObject<HTMLCanvasElement>,
  end: number, initial: number, setStation: (index: number) => void,
) {
  const travel = useRef<Travel>((index) => index);

  useLayoutEffect(() => {
    const container = route.current;
    const scene = stage.current;
    const surface = canvas.current;
    if (!container || !scene || !surface) return;
    const viewport = scene;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const gait = createGait();
    const actor = createJourneyActor(surface, schedule);
    const runway = viewport.querySelector<HTMLElement>(".journey-runway");
    let frame = 0;
    let breath = 0;
    let time = 0;
    let station = -1;
    let target = 0;
    let progress = 0;
    let pan: Pan | null = null;
    let movement = 0;
    let movedAt = 0;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;

    function schedule() {
      window.clearTimeout(breath);
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function measure() {
      if (!container) return;
      const bounds = container.getBoundingClientRect();
      const distance = Math.max(1, bounds.height - viewport.offsetHeight);
      const next = clamp(-bounds.top / distance) * end;
      const delta = next - target;
      if (Math.abs(delta) > .001) {
        if (pan && Math.abs(next - pan.to) > .006) pan = null;
        movement = delta < 0 ? delta : Math.max(0, movement) + delta;
        movedAt = performance.now();
      }
      target = next;
      if (target > 0 && !motion.matches) actor.prepare();
      schedule();
    }

    function draw(now: number) {
      frame = 0;
      const dt = time ? Math.min(80, now - time) : 16;
      time = now;
      const blend = motion.matches ? 1 : 1 - Math.exp(-dt / 85);
      const before = progress;
      if (motion.matches) pan = null;
      if (pan) {
        const u = clamp((now - pan.start) / pan.duration);
        progress = pan.from + (pan.to - pan.from) * u * u * (3 - 2 * u);
        if (u === 1) pan = null;
      } else {
        progress += (target - progress) * blend;
      }
      if (!pan && Math.abs(target - progress) < .001) progress = target;
      if (before !== progress) {
        viewport.style.setProperty("--journey-progress", (progress / end).toFixed(5));
      }
      if (x !== targetX || y !== targetY) {
        x += (targetX - x) * blend;
        y += (targetY - y) * blend;
        if (Math.abs(x - targetX) + Math.abs(y - targetY) < .002) {
          x = targetX;
          y = targetY;
        }
        viewport.style.setProperty("--look-x", x.toFixed(3));
        viewport.style.setProperty("--look-y", y.toFixed(3));
      }

      // A direct jump shows only the selected card, even when it passes other stops.
      const next = pan ? (now < pan.switchAt ? pan.station : pan.to) : Math.round(progress);
      if (station !== next) {
        station = next;
        setStation(next);
      }

      const inStory = station > 0 && station < end;
      const animate = actor.ready && !motion.matches;
      // An upward scroll can arrive before the camera has caught up with the
      // last downward scroll. Only actual input is allowed to start a step.
      if (now - movedAt > 1000 || station === end || target === 0) movement = 0;
      // The close-up ends on a short lead-and-collect step at the doorway.
      const distance = pan?.to === end && movement > 0 ? .08 : movement;
      const pose = gait(distance, dt, !animate || !inStory);
      if (animate && inStory) movement = 0;
      if (animate && station > 0) actor.draw(pose.frame, pose.active);
      else actor.reset();
      if (runway) runway.style.setProperty("--footfall", pose.ground.toFixed(4));

      if (pan || progress !== target || pose.active || x !== targetX || y !== targetY) {
        schedule();
      } else {
        time = 0;
        if (animate && inStory) {
          breath = window.setTimeout(() => { time = now; schedule(); }, 115);
        }
      }
    }

    travel.current = (index, offset = 0) => {
      const dest = clamp((offset ? pan?.to ?? index : index) + offset, end);
      const bounds = container.getBoundingClientRect();
      const distance = bounds.height - viewport.offsetHeight;
      const goingBack = dest < target;
      const start = performance.now();
      const approach = dest === end && station === end - 1;
      const walking = !goingBack && station > 0 && dest < end;
      pan = motion.matches ? null : {
        from: progress, to: dest, start, station: Math.max(0, station),
        duration: goingBack ? 360 : approach ? 780 : walking ? 1140 : 680,
        switchAt: start + (goingBack ? 180 : approach ? 720 : 340),
      };
      // Move the actual scroll anchor once. Wheel/touch input can interrupt
      // this camera move immediately without a racing browser smooth scroll.
      window.scrollTo({ top: window.scrollY + bounds.top + distance * dest / end, behavior: "instant" });
      measure();
      return dest;
    };

    function look(event: PointerEvent) {
      if (motion.matches || event.pointerType !== "mouse") return;
      const bounds = viewport.getBoundingClientRect();
      targetX = 2 * (event.clientX - bounds.left) / bounds.width - 1;
      targetY = 2 * (event.clientY - bounds.top) / bounds.height - 1;
      schedule();
    }
    function resetLook() {
      targetX = targetY = 0;
      schedule();
    }
    function reset() {
      window.clearTimeout(breath);
      cancelAnimationFrame(frame);
      time = frame = movement = 0;
      pan = null;
      gait(0, 0, true);
      if (!document.hidden && !motion.matches) actor.prepare();
      resetLook();
    }
    const preload = window.setTimeout(() => {
      if (!motion.matches && !document.hidden) actor.prepare();
    }, 80);
    const resize = new ResizeObserver(measure);
    resize.observe(container);
    resize.observe(scene);
    window.addEventListener("scroll", measure, { passive: true });
    viewport.addEventListener("pointermove", look, { passive: true });
    viewport.addEventListener("pointerleave", resetLook);
    document.addEventListener("visibilitychange", reset);
    motion.addEventListener("change", reset);
    if (initial) {
      const bounds = container.getBoundingClientRect();
      const distance = bounds.height - viewport.offsetHeight;
      window.scrollTo({ top: window.scrollY + bounds.top + distance * initial / end, behavior: "instant" });
    }
    measure();
    progress = target;
    viewport.style.setProperty("--journey-progress", (progress / end).toFixed(5));
    movement = 0;
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", measure);
      viewport.removeEventListener("pointermove", look);
      viewport.removeEventListener("pointerleave", resetLook);
      document.removeEventListener("visibilitychange", reset);
      motion.removeEventListener("change", reset);
      cancelAnimationFrame(frame);
      window.clearTimeout(preload);
      window.clearTimeout(breath);
      actor.dispose();
    };
  }, [route, stage, canvas, end, initial, setStation]);

  return (index: number, offset?: number) => travel.current(index, offset);
}
