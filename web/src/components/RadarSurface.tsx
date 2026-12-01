import type { ReactNode } from "react";
import { assetUrl } from "../lib/portfolio";
import "../radar-workspace.css";

export function RadarSurface({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`radar-workspace ${className}`}>{children}</div>;
}

export function RadarInstrument() {
  return <div className="radar-instrument" data-illuminate aria-hidden="true">
    <div className="radar-orbit"><i /></div>
    <img src={assetUrl("assets/workspace-radar.webp")} alt="" decoding="async" />
  </div>;
}
