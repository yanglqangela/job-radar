import { useState } from "react";
import { assetUrl } from "../../lib/portfolio";

// The original transparent artwork is wider than its visible crop.
const candidates = [640, 1024, 1536].map((width) =>
  `${assetUrl(`assets/hero-character-${width}.webp`)} ${width}w`
);
const sources = candidates.join(", ");
const mobileSources = candidates.slice(0, 2).join(", ");

export function PortfolioPortrait({ compact = false }: { compact?: boolean }) {
  const [fallback, setFallback] = useState(false);
  return (
    <picture style={{ display: "contents" }}>
      {!fallback && <>
        <source type="image/webp" media="(max-width: 600px)" srcSet={mobileSources}
          sizes={compact ? "320px" : "166.5vw"} />
        <source type="image/webp" srcSet={sources} sizes={compact
          ? "(max-width: 700px) 320px, min(80vw, 870px)"
          : "(max-width: 900px) and (orientation: portrait) 1005px, min(75vw, 1125px)"} />
      </>}
      <img src={assetUrl("assets/hero-character.png")} alt="" fetchpriority="high" decoding="async"
        onError={fallback ? undefined : () => setFallback(true)} />
    </picture>
  );
}
