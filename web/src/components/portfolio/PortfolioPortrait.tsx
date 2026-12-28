import { assetUrl } from "../../lib/portfolio";

const sources = [384, 704, 1024].map(width =>
  `${assetUrl(`assets/navigator-${width}.webp`)} ${width}w`
).join(", ");

export function PortfolioPortrait({ compact = false }: { compact?: boolean }) {
  return (
    <img src={assetUrl("assets/navigator-704.webp")} srcSet={sources}
      sizes={compact ? "(max-width: 700px) 170px, 390px"
        : "(max-width: 900px) and (orientation: portrait) min(69vw, 450px), min(35vw, 500px)"}
      alt="" width={1024} height={1536} fetchpriority="high" decoding="async" />
  );
}
