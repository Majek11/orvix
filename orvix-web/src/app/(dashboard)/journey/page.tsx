"use client";

import { useState, useEffect, useCallback } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bug,
  ClipboardList,
  Code2,
  Compass,
  Crosshair,
  FileText,
  History,
  Layers,
  Map as MapIcon,
  Siren,
  TrendingUp,
  Users,
} from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  fetchAdaptiveJourney,
  skipRecommendation,
  startRecommendation,
  submitRecommendationFeedback,
  AdaptiveJourneyResponse,
  RecommendationHistoryItem,
  COMPLEXITY_LABELS,
  SCENARIO_TYPE_LABELS,
} from "@/lib/journeyApi";

// ── Display maps ──────────────────────────────────────────────────────────────

type Tone = "success" | "alert" | "secondary" | "outline" | "default";

const EVIDENCE_TIER_CONFIG: Record<string, { label: string; tone: Tone; dot: string }> = {
  NO_EVIDENCE: { label: "No evidence",      tone: "outline",   dot: "bg-border" },
  LIMITED:     { label: "Limited evidence", tone: "alert",     dot: "bg-alert" },
  DEVELOPING:  { label: "Developing",       tone: "secondary", dot: "bg-primary/60" },
  REPEATED:    { label: "Capable",          tone: "default",   dot: "bg-primary" },
  STRONG:      { label: "Strong",           tone: "success",   dot: "bg-success" },
};

const STATUS_TONE: Record<string, { label: string; tone: Tone }> = {
  PENDING:   { label: "Recommended", tone: "alert" },
  STARTED:   { label: "In progress", tone: "default" },
  COMPLETED: { label: "Completed",   tone: "success" },
  SKIPPED:   { label: "Skipped",     tone: "outline" },
};

const TYPE_ICON: Record<string, LucideIcon> = {
  CODING: Code2,
  DEBUGGING: Bug,
  INCIDENT: Siren,
  ARCHITECTURE: Layers,
  POSTMORTEM: ClipboardList,
  LEADERSHIP: Users,
  SYSTEM_DESIGN: MapIcon,
};

const FEEDBACK_OPTIONS = [
  { signal: "USEFUL"        as const, label: "Useful" },
  { signal: "TOO_EASY"      as const, label: "Too easy" },
  { signal: "TOO_DIFFICULT" as const, label: "Too difficult" },
  { signal: "NOT_RELEVANT"  as const, label: "Not relevant" },
];

type Tab = "next" | "progress" | "history";

// ── Helpers ───────────────────────────────────────────────────────────────────

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

/** COMPETENCY_KEYS like ENGINEERING_COMMUNICATION → "Engineering communication". */
const ACRONYMS: Record<string, string> = { api: "API", sql: "SQL", ci: "CI", cd: "CD", ui: "UI", adr: "ADR", sre: "SRE" };
const INDUSTRIES: Record<string, string> = { FINTECH: "Fintech", ECOMMERCE: "E-commerce", MEDIA: "Media" };

function humanize(value: string): string {
  const words = value.replace(/_/g, " ").toLowerCase().split(" ");
  const text = words.map((w) => ACRONYMS[w] ?? w).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function TypeIcon({ type, className }: { type?: string | null; className?: string }) {
  const Icon = (type && TYPE_ICON[type]) || FileText;
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground", className)}>
      <Icon className="size-4" />
    </span>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdaptiveJourneyPage() {
  const [journey, setJourney] = useState<AdaptiveJourneyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("next");
  const [feedbackSent, setFeedbackSent] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAdaptiveJourney()
      .then(setJourney)
      .catch((err) => {
        console.error("Failed to load adaptive journey:", err);
        setError(err.message || "Unable to load your engineering journey at this time.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // Initial load; loading already starts true, so no synchronous state reset is needed here.
    fetchAdaptiveJourney()
      .then(setJourney)
      .catch((err) => {
        console.error("Failed to load adaptive journey:", err);
        setError(err.message || "Unable to load your engineering journey at this time.");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleStart = async (recommendationId: string) => {
    setActionLoading(true);
    try {
      await startRecommendation(recommendationId);
      load();
    } finally {
      setActionLoading(false);
    }
  };

  const handleSkip = async (recommendationId: string) => {
    setActionLoading(true);
    try {
      await skipRecommendation(recommendationId);
      load();
    } finally {
      setActionLoading(false);
    }
  };

  const handleFeedback = async (
    recommendationId: string,
    signal: "USEFUL" | "TOO_EASY" | "TOO_DIFFICULT" | "NOT_RELEVANT"
  ) => {
    await submitRecommendationFeedback(recommendationId, signal);
    setFeedbackSent(recommendationId);
  };

  const header = (
    <PageHeader
      title="Your engineering journey"
      description="Recommendations based on the evidence you have shown so far."
    />
  );

  if (loading) {
    return (
      <PageBody className="max-w-4xl">
        {header}
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </PageBody>
    );
  }

  if (error) {
    return (
      <PageBody className="max-w-4xl">
        {header}
        <Alert variant="destructive">
          <AlertTitle>Your journey could not load</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={load}>
              Try again
            </Button>
          </AlertAction>
        </Alert>
      </PageBody>
    );
  }

  if (!journey) return null;

  const { currentFocus, nextExperience, alternatives, recentProgress, history } = journey;
  const focusTier = currentFocus?.evidenceLevel ? EVIDENCE_TIER_CONFIG[currentFocus.evidenceLevel] : undefined;

  return (
    <PageBody className="max-w-4xl">
      {header}

      {/* Current focus */}
      {currentFocus && (
        <Card>
          <CardHeader className="flex-row items-start gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
              <Crosshair className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="type-small text-muted-foreground">Current focus</span>
                {focusTier && <Badge variant={focusTier.tone}>{focusTier.label}</Badge>}
              </div>
              <CardTitle className="type-h3">
                {currentFocus.competencyName}
                <span className="type-small ml-2 font-normal text-muted-foreground">{currentFocus.competencyCategory}</span>
              </CardTitle>
              <CardDescription className="type-body">{currentFocus.narrativeSummary}</CardDescription>
            </div>
          </CardHeader>
        </Card>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList>
          <TabsTrigger value="next">Next experience</TabsTrigger>
          <TabsTrigger value="progress">Recent progress</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        {/* Next experience */}
        <TabsContent value="next" className="flex flex-col gap-6 pt-4">
          {nextExperience ? (
            <>
              <Card>
                <CardHeader className="gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <TypeIcon type={nextExperience.type} />
                    <Badge variant="secondary">{COMPLEXITY_LABELS[nextExperience.complexity] ?? humanize(nextExperience.complexity)}</Badge>
                    <span className="type-small text-muted-foreground">
                      {SCENARIO_TYPE_LABELS[nextExperience.type] ?? humanize(nextExperience.type)}
                      {nextExperience.industry && ` · ${INDUSTRIES[nextExperience.industry] ?? humanize(nextExperience.industry)}`}
                    </span>
                  </div>
                  <CardTitle className="type-h2">{nextExperience.title}</CardTitle>
                  {nextExperience.targetCompetencies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {nextExperience.targetCompetencies.map((k) => (
                        <Badge key={k} variant="outline">
                          {humanize(k)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <p className="type-body whitespace-pre-wrap text-foreground">{nextExperience.context}</p>
                  <Alert>
                    <Compass />
                    <AlertTitle>Why this experience</AlertTitle>
                    <AlertDescription>{nextExperience.whyExplanation}</AlertDescription>
                  </Alert>
                </CardContent>
                <CardFooter className="flex flex-col items-stretch gap-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="lg" onClick={() => handleStart(nextExperience.recommendationId)} disabled={actionLoading}>
                      Begin experience
                    </Button>
                    <Button size="lg" variant="outline" onClick={() => handleSkip(nextExperience.recommendationId)} disabled={actionLoading}>
                      Show me something else
                    </Button>
                  </div>
                  <div className="flex flex-col gap-2 border-t pt-4">
                    {feedbackSent !== nextExperience.recommendationId ? (
                      <>
                        <span className="type-small text-muted-foreground">Is this recommendation useful?</span>
                        <div className="flex flex-wrap gap-2">
                          {FEEDBACK_OPTIONS.map(({ signal, label }) => (
                            <Button
                              key={signal}
                              size="sm"
                              variant="outline"
                              onClick={() => handleFeedback(nextExperience.recommendationId, signal)}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <span className="type-small text-success-foreground">Feedback recorded. Thank you.</span>
                    )}
                  </div>
                </CardFooter>
              </Card>

              {alternatives.length > 0 && (
                <section className="flex flex-col gap-3">
                  <h3 className="type-h3">Other experiences</h3>
                  <ul className="flex flex-col gap-2">
                    {alternatives.map((alt) => (
                      <li key={alt.scenarioId} className="flex items-start gap-3 rounded-xl border bg-card p-4">
                        <TypeIcon type={alt.type} />
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="type-label text-foreground">{alt.title}</span>
                            <Badge variant="secondary">{COMPLEXITY_LABELS[alt.complexity] ?? humanize(alt.complexity)}</Badge>
                          </div>
                          {alt.targetCompetencies.length > 0 && (
                            <span className="type-small text-muted-foreground">
                              {alt.targetCompetencies.slice(0, 3).map(humanize).join(", ")}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Compass />
                </EmptyMedia>
                <EmptyTitle>No recommendation yet</EmptyTitle>
                <EmptyDescription>Complete your first engineering experience to generate evidence.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </TabsContent>

        {/* Recent progress */}
        <TabsContent value="progress" className="flex flex-col gap-4 pt-4">
          <p className="type-body text-muted-foreground">
            <span className="font-medium text-foreground">{recentProgress.totalEvidenceCount}</span> evidence items so far.
          </p>
          {recentProgress.items.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <TrendingUp />
                </EmptyMedia>
                <EmptyTitle>No evidence yet</EmptyTitle>
                <EmptyDescription>Start your first experience and the evidence you earn will show here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border bg-card">
              {recentProgress.items.map((item) => {
                const tier = EVIDENCE_TIER_CONFIG[
                  item.currentLevel === "NOT_OBSERVED" ? "NO_EVIDENCE" :
                  item.currentLevel === "INTRODUCED"   ? "LIMITED"     :
                  item.currentLevel === "DEVELOPING"   ? "DEVELOPING"  :
                  item.currentLevel === "CAPABLE"      ? "REPEATED"    : "STRONG"
                ] ?? EVIDENCE_TIER_CONFIG.NO_EVIDENCE;
                return (
                  <li key={item.competencyKey} className="flex items-center gap-3 px-5 py-3.5">
                    <span className={cn("size-2 shrink-0 rounded-full", tier.dot)} />
                    <span className="type-label min-w-0 flex-1 truncate text-foreground">{item.competencyName}</span>
                    <Badge variant={tier.tone}>{tier.label}</Badge>
                    <span className="type-small hidden shrink-0 text-muted-foreground sm:inline">
                      {item.evidenceCount} evidence
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        {/* History */}
        <TabsContent value="history" className="flex flex-col gap-2 pt-4">
          {history.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <History />
                </EmptyMedia>
                <EmptyTitle>No history yet</EmptyTitle>
                <EmptyDescription>Recommendations you start or skip will be listed here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            history.map((item: RecommendationHistoryItem) => {
              const status = STATUS_TONE[item.status] ?? { label: humanize(item.status), tone: "outline" as Tone };
              return (
                <div key={item.id} className="flex items-start gap-3 rounded-xl border bg-card p-4">
                  <TypeIcon type={item.scenarioType} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="type-label text-foreground">{item.scenarioTitle}</span>
                      <Badge variant={status.tone}>{status.label}</Badge>
                    </div>
                    <p className="type-small line-clamp-2 text-muted-foreground">{item.reason}</p>
                    <span className="type-small text-muted-foreground">{relativeDate(item.recommendedAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}
