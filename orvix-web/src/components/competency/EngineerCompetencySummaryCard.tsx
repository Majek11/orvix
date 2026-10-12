"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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

  const focus = devAreas?.developmentAreas[0];

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-xs md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
          L{progression.rankOrder}
        </span>
        <div className="flex flex-col">
          <span className="type-small text-muted-foreground">Your level</span>
          <span className="type-h3 text-foreground">{progression.currentTitle}</span>
        </div>
      </div>

      {focus && (
        <div className="max-w-md rounded-lg bg-alert-soft px-3 py-2.5">
          <span className="type-small font-medium text-alert-foreground">Current focus: {focus.competencyName}</span>
          <p className="type-small text-alert-foreground">{focus.reason}</p>
        </div>
      )}

      <Link href="/competency" className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}>
        View competencies
        <ArrowRight data-icon="inline-end" />
      </Link>
    </div>
  );
}
