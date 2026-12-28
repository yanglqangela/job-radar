import type { CSSProperties, ReactNode } from "react";
import { assetUrl, cssAssetUrl } from "../lib/portfolio";
import "../radar-workspace.css";

export function RadarSurface({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`radar-workspace ${className}`}
    style={{ "--radar-scene": cssAssetUrl("assets/gallery/atrium.webp") } as CSSProperties}>
    {children}
  </div>;
}

export function RadarInstrument() {
  return <div className="radar-instrument" data-illuminate data-tilt aria-hidden="true">
    <img src={assetUrl("assets/gallery/radar.webp")} alt="" decoding="async" />
  </div>;
}
