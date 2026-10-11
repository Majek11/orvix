"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchProgressionStatus, fetchDevelopmentAreas, ProgressionStatusResponse, DevelopmentAreaResponse } from "@/lib/competencyApi";

export default function EngineerCompetencySummaryCard() {
  const [progression, setProgression] = useState<ProgressionStatusResponse | null>(null);
  const [devAreas, setDevAreas] = useState<DevelopmentAreaResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchProgressionStatus(), fetchDevelopmentAreas()])
      .then(([prog, dev]) => {
        setProgression(prog);
        setDevAreas(dev);
      })
      .catch((e) => console.error("Failed loading summary:", e))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !progression) return null;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center space-x-4">
        <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center font-bold text-sm">
          L{progression.rankOrder}
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-gray-400">Progression Level</span>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">ACTIVE</span>
          </div>
          <h4 className="font-extrabold text-base text-black">{progression.currentTitle}</h4>
        </div>
      </div>

      {devAreas && devAreas.developmentAreas.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 max-w-md text-xs">
          <span className="font-bold text-amber-900 uppercase text-[10px] tracking-wider block">CURRENT DEVELOPMENT FOCUS</span>
          <p className="text-amber-950 font-medium">{devAreas.developmentAreas[0].competencyName}: {devAreas.developmentAreas[0].reason}</p>
        </div>
      )}

      <Link
        href="/competency"
        className="px-4 py-2 bg-black text-white text-xs font-bold uppercase tracking-wider rounded hover:bg-gray-800 transition-colors whitespace-nowrap text-center"
      >
        View Engineering Profile →
      </Link>
    </div>
  );
}
