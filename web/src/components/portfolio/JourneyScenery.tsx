import { assetUrl } from "../../lib/portfolio";
import "../../journey-scenery.css";

export function JourneyScenery() {
  return (
    <div className="journey-scenery" aria-hidden="true">
      <img className="journey-scenery-hall" src={assetUrl("assets/observatory-walkway.webp")}
        alt="" decoding="async" fetchPriority="high" />
      <div className="journey-scenery-haze" />
    </div>
  );
}
