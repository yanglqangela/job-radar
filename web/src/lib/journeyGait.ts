/**
 * Frames 0–59 form a continuous stride with a heel contact every 30 frames.
 * A scroll delta requests travel. The clock and the planted foot set the pace.
 * The two departures have different cell counts but the same duration.
 */
const HALF = 30;
const START_TICKS = 24;
const LAND_TICKS = 26;
const CELLS = 20;
const LAUNCH = 60;
const LAND = 80;
const REST = 120;
const LEFT_LAUNCH = 128;
const THRESHOLD = .012; // ignore a few pixels of touch jitter

type Motion = "still" | "start" | "stride" | "settle";

// Distance in stride lengths. Match the support ankle of the source walk:
// the heel lands 285 mm ahead, rolls 582 mm and rests 24 mm off centre.
function travel(state: Motion, support: number, u: number) {
  const offset = support ? -.024 : .024;
  if (state === "start") return (.297 - offset) * u * u * (1.66 - .66 * u) / 1.164;
  if (state === "stride") return .5 * u;
  if (state === "settle") return (.285 - offset) * (1 - (1 - u) ** 1.65) / 1.164;
  return 0;
}

export function createGait() {
  let state: Motion = "still";
  let frame = 0;
  let support = 0;
  let lead = 0;
  let runway = 0;
  let remaining = 0;
  let pending = 0;
  let quiet = 0;

  return (distance: number, milliseconds: number, reduced: boolean) => {
    const dt = Math.max(0, Math.min(80, milliseconds));
    if (reduced || milliseconds > 500) {
      state = "still";
      runway = support = lead = frame = quiet = remaining = pending = 0;
      return { frame: REST, state, active: false, ground: runway };
    }

    remaining = Math.max(0, remaining - dt);
    if (distance < -.001) {
      // On a return, finish the current weight transfer, then stay planted.
      pending = remaining = 0;
    } else if (distance > 0) {
      pending += distance;
      quiet = 0;
      if (pending >= THRESHOLD) {
        remaining = Math.max(remaining, pending > .12 ? 550 : 120);
        pending = 0;
      }
    } else if ((quiet += dt) > 115) {
      pending = 0;
    }

    if (state === "still") {
      if (!remaining) return { frame: REST, state, active: false, ground: runway };
      state = "start";
      support = lead;
      lead = 1 - lead;
      frame = 0;
    }

    // The cadence is set by elapsed time. Wheel acceleration, trackpad inertia
    // and the browser's smooth-scroll easing cannot reverse or stretch a step.
    const length = state === "stride" ? HALF : state === "start" ? START_TICKS : LAND_TICKS;
    frame += dt * .06;
    if (frame >= length) {
      runway += travel(state, support, 1);
      frame -= length;
      if (state === "settle") {
        frame = 0;
        state = "still";
      } else {
        if (state === "stride") support = 1 - support;
        state = remaining ? "stride" : "settle";
      }
    }
    const u = frame / (state === "stride" ? HALF : state === "start" ? START_TICKS : LAND_TICKS);
    const cell = state === "start" ? (support ? LEFT_LAUNCH + u * 16 : LAUNCH + u * CELLS)
      : state === "stride" ? support * HALF + frame
      : state === "settle" ? LAND + (support + u) * CELLS : REST;
    return {
      frame: Math.floor(cell), state, active: state !== "still" || remaining > 0,
      ground: runway + travel(state, support, u),
    };
  };
}
