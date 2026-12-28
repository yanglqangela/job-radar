/**
 * The sheet has a 48-pose stride (heel strikes at 0 and 24) and an eight-pose
 * stop for each supporting foot. Finish the loaded step before coming to rest.
 */
const STRIDE = 48;
const HALF = STRIDE / 2;
const SETTLE = 8;

// Each foot carries weight from heel strike until toe-off. At rest both are planted.
function contact(position: number, settled: number) {
  const lift = Math.max(0, Math.min(1, (position - .51) * 8, (1 - position) * 8));
  return 1 - lift * (1 - settled);
}

export function createGait() {
  let phase = 0;
  let pace = 0;
  let direction = 1;
  let settling = SETTLE;
  let support = 0;
  let quiet = 0;
  return (distance: number, milliseconds: number, reduced: boolean) => {
    const dt = Math.max(1, Math.min(50, milliseconds));
    const speed = 1000 * Math.abs(distance) / dt;
    if (reduced) {
      phase = pace = support = quiet = 0;
      direction = 1;
      settling = SETTLE;
    } else {
      if (speed > .028) direction = Math.sign(distance);
      quiet = speed > .028 ? 0 : quiet + dt;
      const moving = quiet < 64 && (speed > .028 || settling < SETTLE);
      const cadence = moving ? Math.min(1.24, .66 + speed * .22) : 0;
      pace += (cadence - pace) * (1 - Math.exp(-dt / 72));
      if (settling > 0 && moving) {
        settling = Math.max(0, settling - dt / 19);
      } else if (settling > 0) {
        settling = Math.min(SETTLE, settling + dt / 30);
      } else {
        const next = phase + direction * Math.max(moving ? .6 : 1.1, pace) * dt * STRIDE / 1000;
        const contactIndex = direction > 0 ? Math.floor : Math.ceil;
        if (!moving && contactIndex(next / HALF) !== contactIndex(phase / HALF)) {
          support = (contactIndex(next / HALF) + 2) % 2;
          phase = support * HALF;
          settling = .01;
        } else {
          phase = (next + STRIDE) % STRIDE;
        }
      }
    }
    const ground = phase / STRIDE;
    return {
      frame: settling > 0 ? STRIDE + support * SETTLE + Math.ceil(settling) - 1 : Math.floor(phase),
      active: settling < SETTLE,
      ground,
      left: contact((ground + .5) % 1, settling / SETTLE),
      right: contact(ground, settling / SETTLE),
    };
  };
}
