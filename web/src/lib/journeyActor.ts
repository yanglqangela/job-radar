import { assetUrl } from "./portfolio";

const COLUMNS = 18;
const ROWS = 8;

/** Decode offscreen. The poster and the canvas are mutually exclusive. */
export function createJourneyActor(canvas: HTMLCanvasElement, wake: () => void) {
  const context = canvas.getContext("2d");
  const atlas = new Image();
  let ready = false;
  let requested = false;
  let disposed = false;
  let last = -1;

  function prepare() {
    if (!context || requested || disposed) return;
    requested = true;
    const compact = matchMedia("(max-width: 600px)").matches;
    if (compact) {
      canvas.width = 196;
      canvas.height = 448;
    }
    atlas.decoding = "async";
    atlas.fetchPriority = "low";
    atlas.src = assetUrl(compact ? "assets/navigator-stride-sm.webp" : "assets/navigator-stride.webp");
    atlas.decode().then(() => {
      if (disposed || atlas.naturalWidth !== canvas.width * COLUMNS
        || atlas.naturalHeight !== canvas.height * ROWS) return;
      ready = true;
      wake();
    }).catch(() => {
      // A missing or unsupported atlas leaves the standing portrait in place.
    });
  }

  function draw(index: number) {
    if (!ready || !context || disposed || last === index) return;
    const { width, height } = canvas;
    const x = (index % COLUMNS) * width;
    const y = Math.floor(index / COLUMNS) * height;
    // Copy an integer cell, including its transparent pixels. No interpolation
    // between frames, scrolling texture, old silhouettes or async frame writes.
    context.globalCompositeOperation = "copy";
    context.drawImage(atlas, x, y, width, height, 0, 0, width, height);
    last = index;
    canvas.hidden = false;
  }

  return {
    prepare, draw,
    get ready() { return ready; },
    reset() {
      last = -1;
      canvas.hidden = true;
    },
    dispose() {
      disposed = true;
      atlas.removeAttribute("src");
    },
  };
}
