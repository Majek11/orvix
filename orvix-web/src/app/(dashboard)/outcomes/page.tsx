"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronRight, TrendingUp } from "lucide-react";
import { fetchMyOutcomes, EngineeringOutcome, ObservedMetric } from "@/lib/outcomeApi";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

type BadgeVariant = "secondary" | "alert" | "success" | "destructive" | "outline" | "default";

const STATE_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  POSITIVE: { label: "Positive outcome", variant: "success" },
  NEGATIVE: { label: "Negative outcome", variant: "destructive" },
  MIXED: { label: "Mixed outcome", variant: "alert" },
  NEUTRAL: { label: "Neutral outcome", variant: "secondary" },
  UNKNOWN: { label: "Outcome unknown", variant: "outline" },
};

const STATUS_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  PENDING: { label: "Pending", variant: "outline" },
  AVAILABLE: { label: "Awaiting reflection", variant: "default" },
  REFLECTING: { label: "Reflecting", variant: "alert" },
  COMPLETE: { label: "Complete", variant: "success" },
};

function humanize(value: string) {
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function OutcomesPage() {
  const [outcomes, setOutcomes] = useState<EngineeringOutcome[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyOutcomes()
      .then(setOutcomes)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const header = (
    <PageHeader
      title="Outcomes"
      description="See what actually happened after your decisions shipped, compare it with what you expected and reflect on what you would do differently."
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[84px] rounded-xl" />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[120px] rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  const complete = outcomes.filter((o) => o.status === "COMPLETE").length;
  const pending = outcomes.filter((o) => o.status === "AVAILABLE").length;

  const stats = [
    { label: "Outcomes", value: outcomes.length },
    { label: "Awaiting reflection", value: pending },
    { label: "Reflections complete", value: complete },
  ];

  return (
    <PageBody>
      {header}

      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1 rounded-xl border bg-card p-4 shadow-xs">
            <span className="type-h2 text-foreground">{s.value}</span>
            <span className="type-small text-muted-foreground">{s.label}</span>
          </div>
        ))}
      </div>

      {outcomes.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TrendingUp />
            </EmptyMedia>
            <EmptyTitle>No outcomes yet</EmptyTitle>
            <EmptyDescription>Outcomes appear once one of your architecture decision records is accepted.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/decisions" className={cn(buttonVariants({ variant: "outline" }))}>
              Go to decisions
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {outcomes.map((outcome) => {
            const state = STATE_CONFIG[outcome.overallState || "UNKNOWN"] ?? STATE_CONFIG.UNKNOWN;
            const status = STATUS_CONFIG[outcome.status] ?? { label: humanize(outcome.status), variant: "outline" as BadgeVariant };
            const metrics: ObservedMetric[] = outcome.observedMetrics ? JSON.parse(outcome.observedMetrics) : [];
            const successCount = metrics.filter((m) => m.observedState === "SUCCESS").length;
            const negativeCount = metrics.filter((m) => m.observedState === "NEGATIVE").length;

            return (
              <li key={outcome.id}>
                <Link
                  href={`/outcomes/${outcome.id}`}
                  className="group flex items-start justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={status.variant}>{status.label}</Badge>
                      {outcome.overallState && <Badge variant={state.variant}>{state.label}</Badge>}
                    </div>
                    <h3 className="type-h3 text-foreground">{outcome.decisionTitle}</h3>
                    <p className="type-small text-muted-foreground">{outcome.scenarioTitle}</p>
                    {metrics.length > 0 && (successCount > 0 || negativeCount > 0) && (
                      <div className="type-small flex flex-wrap items-center gap-3">
                        {successCount > 0 && (
                          <span className="text-success-foreground">
                            {successCount} metric{successCount !== 1 ? "s" : ""} improved
                          </span>
                        )}
                        {negativeCount > 0 && (
                          <span className="text-destructive">
                            {negativeCount} metric{negativeCount !== 1 ? "s" : ""} worse than expected
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {outcome.revealedAt && (
                      <span className="type-small text-muted-foreground">{new Date(outcome.revealedAt).toLocaleDateString()}</span>
                    )}
                    <span className="type-small flex items-center gap-1 font-medium text-link">
                      {outcome.status === "COMPLETE" ? "View outcome" : "Reflect"}
                      <ChevronRight className="size-3.5 transition-transform duration-150 ease-snappy group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PageBody>
  );
}
