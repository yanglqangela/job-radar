/**
 * Frames 0–59 form a continuous stride with a heel contact every 30 frames.
 * Departure, the two landings and the planted breathing poses have their own
 * cells. A scroll delta is a request to travel, never a position in the film.
 */
const HALF = 30;
const LEAD = 20;
const LAUNCH = 60;
const LAND = 80;
const REST = 120;
const LEFT_LAUNCH = 128;
const THRESHOLD = .012; // ignore a few pixels of touch jitter

type Motion = "still" | "start" | "stride" | "settle";

export function createGait() {
  let state: Motion = "still";
  let frame = 0;
  let support = 0;
  let lead = 0;
  let runway = 0;
  let remaining = 0;
  let pending = 0;
  let quiet = 0;
  let stopping = false;

  return (distance: number, milliseconds: number, reduced: boolean) => {
    const dt = Math.max(0, Math.min(80, milliseconds));
    if (reduced || milliseconds > 500) {
      state = "still";
      runway = support = lead = frame = quiet = remaining = pending = 0;
      stopping = false;
      return { frame: REST, state, active: false, ground: runway };
    }

    remaining = Math.max(0, remaining - dt);
    if (distance < -.001) {
      // On a return, finish the current weight transfer, then stay planted.
      stopping = true;
      pending = remaining = 0;
    } else if (distance > 0) {
      pending += distance;
      quiet = 0;
      if (pending >= THRESHOLD) {
        stopping = false;
        remaining = Math.max(remaining, pending > .12 ? 425 : 120);
        pending = 0;
      }
    } else if ((quiet += dt) > 115) {
      pending = 0;
    }

    if (state === "still") {
      if (!remaining) {
        frame = (frame + dt) % 4400;
        const breath = Math.round(3.5 * (1 - Math.cos(frame * Math.PI / 2200)));
        return { frame: REST + breath, state, active: false, ground: runway };
      }
      state = "start";
      support = lead;
      lead = 1 - lead;
      frame = 0;
    }

    // The cadence is set by elapsed time. Wheel acceleration, trackpad inertia
    // and the browser's smooth-scroll easing cannot reverse or stretch a step.
    const rate = stopping ? 1.18 : 1;
    const count = dt * .06 * rate;
    const length = state === "stride" ? HALF : LEAD;
    const speed = state === "start" ? frame / LEAD : state === "settle" ? 1 - frame / LEAD : 1;
    runway = (runway + count * speed / (HALF * 2)) % 1;
    frame += count;
    if (frame >= length) {
      frame -= length;
      if (state === "settle") {
        frame = 0;
        state = "still";
      } else {
        if (state === "stride") support = 1 - support;
        state = remaining ? "stride" : "settle";
      }
    }
    const cell = state === "start" ? (support ? LEFT_LAUNCH + frame * 16 / LEAD : LAUNCH + frame)
      : state === "stride" ? support * HALF + frame
      : state === "settle" ? LAND + support * LEAD + frame : REST;
    return { frame: Math.floor(cell), state, active: state !== "still" || remaining > 0, ground: runway };
  };
}
