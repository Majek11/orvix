"use client";

import { BentoCard } from "./BentoCard";

const AXES = ["API design", "Error handling", "Observability", "Testing", "Security", "Performance"];
const CX = 110;
const CY = 100;
const R = 72;

function polygon(values: number[]) {
  return values
    .map((v, i) => {
      const angle = (Math.PI * 2 * i) / values.length - Math.PI / 2;
      return `${(CX + Math.cos(angle) * R * v).toFixed(1)},${(CY + Math.sin(angle) * R * v).toFixed(1)}`;
    })
    .join(" ");
}

const START = [0.35, 0.3, 0.15, 0.3, 0.25, 0.3];
const EARNED = [0.7, 0.75, 0.55, 0.6, 0.45, 0.65];
const TARGET = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8];

function Illustration() {
  return (
    <div className="mx-auto flex w-full max-w-[320px] flex-col items-center">
      <svg viewBox="-40 0 300 200" className="w-full max-w-[300px]" role="img">
        {[0.33, 0.66, 1].map((ring) => (
          <polygon key={ring} points={polygon(AXES.map(() => ring))} fill="none" stroke="#262a33" strokeWidth="1" />
        ))}
        {AXES.map((_, i) => {
          const angle = (Math.PI * 2 * i) / AXES.length - Math.PI / 2;
          return <line key={i} x1={CX} y1={CY} x2={CX + Math.cos(angle) * R} y2={CY + Math.sin(angle) * R} stroke="#262a33" strokeWidth="1" />;
        })}
        <polygon points={polygon(TARGET)} fill="none" stroke="#8b93a1" strokeWidth="1" strokeDasharray="3 3" />
        <polygon data-evidence points={polygon(START)} fill="rgba(38,109,240,0.22)" stroke="#266df0" strokeWidth="1.5" strokeLinejoin="round" />
        {AXES.map((axis, i) => {
          const angle = (Math.PI * 2 * i) / AXES.length - Math.PI / 2;
          const x = CX + Math.cos(angle) * (R + 14);
          const y = CY + Math.sin(angle) * (R + 12);
          return (
            <text key={axis} x={x} y={y} fill="#8b93a1" fontSize="8.5" textAnchor={Math.abs(Math.cos(angle)) < 0.2 ? "middle" : Math.cos(angle) > 0 ? "start" : "end"} dominantBaseline="middle">
              {axis}
            </text>
          );
        })}
      </svg>
      <div className="relative -mt-1 h-5 w-full text-center text-[12px]">
        <span data-level-before className="absolute inset-x-0 text-muted-foreground">Observability · Limited</span>
        <span data-level-after className="absolute inset-x-0 text-foreground opacity-0">
          Observability · <span className="text-link">Developing</span>
        </span>
      </div>
    </div>
  );
}

export function RadarCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Progress measured in evidence"
      description="Every review adds evidence to the competencies a promotion asks for, so you can see what moved and why."
      illustration={<Illustration />}
      buildTimeline={(tl, q) => {
        tl.to(q("[data-evidence]"), { attr: { points: polygon(EARNED) }, duration: 1.1, ease: "power3.inOut" }, 0)
          .to(q("[data-level-before]"), { opacity: 0, y: -4, duration: 0.2 }, 0.8)
          .fromTo(q("[data-level-after]"), { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 0.85);
      }}
    />
  );
}
