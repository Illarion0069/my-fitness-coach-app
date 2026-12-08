import type { CSSProperties } from "react";
import "./SeasonalSnow.css";

// Stable, sparse particles: no timers, assets, network requests or layout changes.
const flakes = Array.from({ length: 32 }, (_, index) => ({
  "--snow-left": `${(index * 37 + 3) % 100}%`,
  "--snow-size": `${2 + (index % 3)}px`,
  "--snow-duration": `${14 + (index % 9)}s`,
  "--snow-delay": `${-((index * 7) % 23)}s`,
  "--snow-drift": `${(index % 2 === 0 ? 1 : -1) * (18 + (index % 5) * 8)}px`,
} as CSSProperties));

export default function SeasonalSnow() {
  return (
    <div className="seasonal-snow" aria-hidden="true">
      {flakes.map((style, index) => (
        <span key={index} className="seasonal-snow__flake" style={style} />
      ))}
    </div>
  );
}