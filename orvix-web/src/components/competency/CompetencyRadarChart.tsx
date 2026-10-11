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

  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-6 shadow-xs flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-4">
        <div>
          <h3 className="font-extrabold text-sm uppercase tracking-wider text-gray-900 dark:text-white">
            Competency Radar & Skill Distribution
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Visualizing mastery across 12 core backend engineering domains
          </p>
        </div>
        <div className="flex items-center space-x-4 text-[10px] font-mono">
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" />
            <span className="text-gray-700 dark:text-gray-300">Your Evidence</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-500 inline-block" />
            <span className="text-gray-700 dark:text-gray-300">Promotion Target</span>
          </div>
        </div>
      </div>

      <div className="relative w-[400px] h-[400px]">
        <svg viewBox="0 0 400 400" className="w-full h-full">
          {/* Concentric grid circles */}
          {[1, 2, 3, 4].map(level => (
            <circle
              key={level}
              cx={center}
              cy={center}
              r={(level / maxScore) * radius}
              fill="none"
              stroke="#E5E7EB"
              strokeDasharray={level === maxScore ? undefined : "2 2"}
              className="dark:stroke-gray-800"
            />
          ))}

          {/* Axis spokes */}
          {competencies.map((_, i) => {
            const { x, y } = getCoordinates(i, maxScore);
            return (
              <line
                key={i}
                x1={center}
                y1={center}
                x2={x}
                y2={y}
                stroke="#F3F4F6"
                className="dark:stroke-gray-800"
              />
            );
          })}

          {/* Promotion Benchmark Target Polygon */}
          <polygon
            points={targetPoints}
            fill="none"
            stroke="#10B981"
            strokeWidth="2"
            strokeDasharray="4 4"
            opacity="0.7"
          />

          {/* User Score Polygon */}
          <polygon
            points={points}
            fill="rgba(79, 70, 229, 0.25)"
            stroke="#4F46E5"
            strokeWidth="2.5"
            className="transition-all duration-500"
          />

          {/* Score Nodes & Labels */}
          {competencies.map((comp, i) => {
            const score = getLevelScore(comp.currentLevel);
            const { x, y } = getCoordinates(i, score);
            const labelPos = getCoordinates(i, maxScore + 0.65);
            const isHovered = hoveredIndex === i;

            return (
              <g key={comp.key}>
                {/* Node point */}
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 6 : 4}
                  fill="#4F46E5"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />

                {/* Domain Label */}
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={`text-[9px] font-mono font-bold uppercase transition-colors cursor-pointer ${
                    isHovered
                      ? "fill-indigo-600 dark:fill-indigo-400 font-extrabold"
                      : "fill-gray-500 dark:fill-gray-400"
                  }`}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  {comp.name.length > 18 ? comp.name.substring(0, 16) + "..." : comp.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredIndex !== null && competencies[hoveredIndex] && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-black text-white px-3 py-2 rounded-lg text-xs font-sans shadow-xl pointer-events-none space-y-0.5 border border-gray-800">
            <div className="font-bold text-indigo-400">{competencies[hoveredIndex].name}</div>
            <div className="text-[10px] text-gray-300">
              Current Level: <span className="font-bold text-white">{competencies[hoveredIndex].currentLevel}</span>
            </div>
            <div className="text-[9px] text-gray-400 font-mono">
              Evidence items: {competencies[hoveredIndex].evidenceCount}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
