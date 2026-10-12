"use client";

import React, { useState } from "react";
import { CompetencyProfileItem, CompetencyAssessmentLevel } from "@/lib/competencyApi";

interface CompetencyRadarChartProps {
  competencies: CompetencyProfileItem[];
  requiredLevel?: number; // Target level index for promotion (e.g. 3 = CAPABLE)
}

export function CompetencyRadarChart({ competencies, requiredLevel = 3 }: CompetencyRadarChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const getLevelScore = (level: CompetencyAssessmentLevel): number => {
    switch (level) {
      case "STRONG":
        return 4;
      case "CAPABLE":
        return 3;
      case "DEVELOPING":
        return 2;
      case "INTRODUCED":
        return 1;
      default:
        return 0;
    }
  };

  const numItems = competencies.length;
  if (numItems === 0) return null;

  const center = 200;
  const radius = 140;
  const maxScore = 4;

  const getCoordinates = (index: number, score: number) => {
    const angle = (Math.PI * 2 * index) / numItems - Math.PI / 2;
    const r = (score / maxScore) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y };
  };

  // Build SVG polygon points for current profile
  const points = competencies
    .map((c, i) => {
      const { x, y } = getCoordinates(i, getLevelScore(c.currentLevel));
      return `${x},${y}`;
    })
    .join(" ");

  // Build target benchmark polygon points
  const targetPoints = competencies
    .map((_, i) => {
      const { x, y } = getCoordinates(i, requiredLevel);
      return `${x},${y}`;
    })
    .join(" ");

  const levelLabel = (level: CompetencyAssessmentLevel) => {
    const text = String(level).replace(/_/g, " ").toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border bg-card p-6 shadow-xs">
      <div className="flex w-full flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex flex-col gap-0.5">
          <h3 className="type-h3 text-foreground">Competency radar</h3>
          <p className="type-small text-muted-foreground">Your evidence across {numItems} backend engineering competencies</p>
        </div>
        <div className="type-small flex shrink-0 items-center gap-4 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full bg-primary" />
            Your evidence
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 border-t-2 border-dashed border-success" />
            Promotion target
          </span>
        </div>
      </div>

      <div className="relative aspect-square w-full max-w-[400px]">
        <svg viewBox="0 0 400 400" className="size-full">
          {/* Concentric grid circles */}
          {[1, 2, 3, 4].map(level => (
            <circle
              key={level}
              cx={center}
              cy={center}
              r={(level / maxScore) * radius}
              fill="none"
              className="stroke-border"
              strokeDasharray={level === maxScore ? undefined : "2 2"}
            />
          ))}

          {/* Axis spokes */}
          {competencies.map((_, i) => {
            const { x, y } = getCoordinates(i, maxScore);
            return <line key={i} x1={center} y1={center} x2={x} y2={y} className="stroke-border" />;
          })}

          {/* Promotion target polygon */}
          <polygon points={targetPoints} fill="none" className="stroke-success" strokeWidth="2" strokeDasharray="4 4" opacity="0.8" />

          {/* User score polygon */}
          <polygon points={points} className="fill-primary/20 stroke-primary transition-all duration-500" strokeWidth="2.5" />

          {/* Score nodes and labels */}
          {competencies.map((comp, i) => {
            const score = getLevelScore(comp.currentLevel);
            const { x, y } = getCoordinates(i, score);
            const labelPos = getCoordinates(i, maxScore + 0.65);
            const isHovered = hoveredIndex === i;

            return (
              <g key={comp.key}>
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 6 : 4}
                  className="cursor-pointer fill-primary stroke-card transition-all"
                  strokeWidth="2"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={`cursor-pointer text-[10px] transition-colors ${isHovered ? "fill-foreground font-medium" : "fill-muted-foreground"}`}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  {comp.name.length > 18 ? comp.name.substring(0, 16) + "…" : comp.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover tooltip */}
        {hoveredIndex !== null && competencies[hoveredIndex] && (
          <div className="pointer-events-none absolute left-1/2 top-2 flex -translate-x-1/2 flex-col gap-0.5 rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-md">
            <span className="type-small font-medium">{competencies[hoveredIndex].name}</span>
            <span className="text-[12px] text-muted-foreground">
              Level: {levelLabel(competencies[hoveredIndex].currentLevel)} · {competencies[hoveredIndex].evidenceCount} evidence
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
