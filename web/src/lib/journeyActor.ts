import { assetUrl } from "./portfolio";

type Sheet = ImageBitmap | HTMLImageElement;
let preview: Promise<Blob | null> | undefined;

async function download(name: string, init?: RequestInit) {
  const response = await fetch(assetUrl("assets/" + name), init);
  if (!response.ok) throw new Error("Missing guide poses");
  return response.blob();
}

// Request the small sheet alongside the home page data. Keep only compressed
// bytes between visits, never a canvas or a bitmap that another view may close.
export function primeJourneyPreview() {
  if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  return preview ??= download("navigator-preview.avif").catch(() => null);
}

async function decode(blob: Blob): Promise<Sheet> {
  // HTMLImageElement can otherwise trigger a second, synchronous decode on draw.
  if (typeof createImageBitmap === "function") return createImageBitmap(blob);
  const image = new Image();
  const objectUrl = URL.createObjectURL(blob);
  try {
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function release(sheet?: Sheet) {
  if (sheet && "close" in sheet) sheet.close();
}

/** One visible surface, even when the large sheet arrives midway through a step. */
export function createJourneyActor(canvas: HTMLCanvasElement, wake: () => void) {
  const context = canvas.getContext("2d");
  const controller = new AbortController();
  let full: Sheet | undefined;
  let light: Sheet | undefined;
  let requested = false;
  let last = -1;

  function prepare() {
    if (!context || requested || controller.signal.aborted) return;
    requested = true;
    const compact = matchMedia("(max-width: 600px)").matches;
    const name = compact ? "navigator-stride-sm.webp" : "navigator-stride.webp";
    primeJourneyPreview()?.then(async blob => {
      if (controller.signal.aborted) return;
      if (!blob) {
        preview = undefined; // Retry on a future visit, never twice on this page.
        return;
      }
      if (full) return;
      const sheet = await decode(blob);
      if (controller.signal.aborted || full || sheet.width !== 140 * 9 || sheet.height !== 320 * 8) {
        release(sheet);
        return;
      }
      light = sheet;
      wake();
    }).catch(() => { /* Browsers without AVIF still get the WebP animation. */ });
    download(name, { signal: controller.signal, priority: "low" }).then(decode).then(sheet => {
      if (controller.signal.aborted || sheet.width !== (compact ? 196 : 224) * 18
        || sheet.height !== (compact ? 448 : 512) * 8) {
        release(sheet);
        return;
      }
      full = sheet;
      if (last === -1) dropPreview();
      wake();
    }).catch(() => { /* Keep the preview or standing portrait while offline. */ });
  }

  function dropPreview() {
    release(light);
    light = undefined;
    last = -1;
  }

  function reset() {
    last = -1;
    canvas.hidden = true;
  }

  function draw(frame: number, walking: boolean) {
    // Upgrade at a planted pose. The preview contains every other frame of
    // the exact same walk. Its idle pose is the sharp, separate poster.
    if (full && light && (!walking || last === -1)) dropPreview();
    if (light && !walking) return reset();
    const sheet = light ?? full;
    if (!sheet || !context) return;
    const index = light ? Math.floor(frame / 2) : frame;
    if (last === index) return;
    const columns = light ? 9 : 18;
    const width = sheet.width / columns;
    const height = sheet.height / 8;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // Copy a whole cell including transparent pixels. Never blend two poses.
    context.globalCompositeOperation = "copy";
    context.drawImage(sheet, index % columns * width, Math.floor(index / columns) * height,
      width, height, 0, 0, width, height);
    last = index;
    canvas.hidden = false;
  }

  return {
    prepare, draw, reset,
    get ready() { return !!(full || light); },
    dispose() {
      controller.abort();
      release(full);
      release(light);
      full = light = undefined;
      reset();
    },
  };
}
