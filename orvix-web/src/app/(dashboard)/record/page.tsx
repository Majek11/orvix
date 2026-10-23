"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bug, ClipboardList, Code2, FileText, Flag, Layers, Map as MapIcon, Siren, Star, Users } from "lucide-react";
import {
  fetchEngineerRecord, featureEvidence, unfeatureEvidence,
  EngineerRecord, FeaturedEvidenceItem, EvidenceTimelineItem,
} from "@/lib/recordApi";
import { CompetencyProfileItem } from "@/lib/competencyApi";
import {
  fetchNextExperience, startRecommendation, skipRecommendation,
  NextExperienceResponse, COMPLEXITY_LABELS,
} from "@/lib/journeyApi";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { PublicProfileCard } from "@/components/record/PublicProfileCard";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

// ── Display maps ──────────────────────────────────────────────────────────────

type Tone = "success" | "alert" | "secondary" | "outline" | "default";

const LEVEL_CONFIG: Record<string, { label: string; tone: Tone; bar: string; width: string }> = {
  NOT_OBSERVED:  { label: "Not observed", tone: "outline",   bar: "bg-border",      width: "w-0" },
  INTRODUCED:    { label: "Introduced",   tone: "secondary", bar: "bg-primary/30",  width: "w-1/5" },
  DEVELOPING:    { label: "Developing",   tone: "alert",     bar: "bg-alert",       width: "w-2/5" },
  CAPABLE:       { label: "Capable",      tone: "default",   bar: "bg-primary",     width: "w-3/5" },
  PROFICIENT:    { label: "Proficient",   tone: "default",   bar: "bg-primary",     width: "w-4/5" },
  EXPERT:        { label: "Expert",       tone: "success",   bar: "bg-success",     width: "w-full" },
};

const SOURCE_LABEL: Record<string, string> = {
  ADR_PROPOSED:         "Decision proposed",
  ADR_APPROVED:         "Decision approved",
  ADR_ACCEPTED:         "Decision accepted",
  OUTCOME_REFLECTION:   "Outcome reflection",
  OUTCOME_ANALYSIS:     "Outcome analysis",
  REVIEW:               "Code review",
  INCIDENT_RESOLVED:    "Incident resolved",
  POSTMORTEM_COMPLETED: "Postmortem",
};

const MILESTONE_LABEL: Record<string, string> = {
  DECISION: "Decision",
  INCIDENT: "Incident",
  PR: "Pull request",
  EXPERIENCE: "Experience",
  COMPETENCY: "Competency",
  OTHER: "Other",
};

const OUTCOME_STATE: Record<string, { label: string; tone: Tone }> = {
  POSITIVE: { label: "Positive outcome", tone: "success" },
  NEGATIVE: { label: "Negative outcome", tone: "alert" },
  MIXED:    { label: "Mixed outcome",    tone: "alert" },
  NEUTRAL:  { label: "Neutral outcome",  tone: "outline" },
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

function humanize(value: string) {
  const text = String(value).replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const sourceLabel = (source: string) => SOURCE_LABEL[source] ?? humanize(source);
const levelOf = (level: string) => LEVEL_CONFIG[level] ?? LEVEL_CONFIG.NOT_OBSERVED;

type Tab = "overview" | "competencies" | "evidence" | "milestones" | "outcomes";

// ── Page ──────────────────────────────────────────────────────────────────────

export default function EngineerRecordPage() {
  const [record, setRecord] = useState<EngineerRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [selectedComp, setSelectedComp] = useState<CompetencyProfileItem | null>(null);
  const [nextExp, setNextExp] = useState<NextExperienceResponse | null>(null);
  const [nextExpLoading, setNextExpLoading] = useState(true);

  useEffect(() => {
    fetchEngineerRecord().then(setRecord).catch(console.error).finally(() => setLoading(false));
    fetchNextExperience().then(setNextExp).catch(console.error).finally(() => setNextExpLoading(false));
  }, []);

  const handleFeature = async (item: FeaturedEvidenceItem) => {
    if (item.featured) {
      await unfeatureEvidence(item.evidenceId);
    } else {
      await featureEvidence(item.evidenceId);
    }
    const updated = await fetchEngineerRecord();
    setRecord(updated);
  };

  const header = (
    <PageHeader title="Engineering record" description="A record of the work you have done and the evidence it produced." />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  if (!record) {
    return (
      <PageBody>
        {header}
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Your record could not load</EmptyTitle>
            <EmptyDescription>Refresh the page to try again.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageBody>
    );
  }

  const NextIcon = (nextExp && TYPE_ICON[nextExp.type]) || FileText;
  const stats = [
    { label: "Evidence", value: record.totalEvidenceCount },
    { label: "Competencies with evidence", value: record.allCompetencies.filter(c => c.evidenceCount > 0).length },
    { label: "Milestones", value: record.milestones.length },
    { label: "Outcomes", value: record.outcomes.length },
    { label: "Reflections", value: record.outcomes.filter(o => o.hasReflection).length },
  ];
  const featured = record.featuredEvidence.filter(f => f.featured);

  return (
    <PageBody>
      <PageHeader title={record.journey.currentTitle} description={record.journey.progressNarrative} />

      <PublicProfileCard />

      {/* Next challenge */}
      {!nextExpLoading && nextExp && (
        <Card>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
              <NextIcon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="type-small text-muted-foreground">Next challenge</span>
                <Badge variant="secondary">{COMPLEXITY_LABELS[nextExp.complexity] ?? humanize(nextExp.complexity)}</Badge>
              </div>
              <span className="type-h3 text-foreground">{nextExp.title}</span>
              <p className="type-small line-clamp-2 text-muted-foreground">{nextExp.whyExplanation}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => skipRecommendation(nextExp.recommendationId).then(() => setNextExp(null)).catch(() => {})}
              >
                Skip
              </Button>
              <Link
                href="/journey"
                onClick={() => startRecommendation(nextExp.recommendationId).catch(() => {})}
                className={cn(buttonVariants())}
              >
                Begin
                <ArrowRight data-icon="inline-end" />
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={(value) => { setActiveTab(value as Tab); setSelectedComp(null); }}>
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="competencies">Competencies</TabsTrigger>
            <TabsTrigger value="evidence">Evidence ({record.totalEvidenceCount})</TabsTrigger>
            <TabsTrigger value="milestones">Milestones</TabsTrigger>
            <TabsTrigger value="outcomes">Outcomes</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview */}
        <TabsContent value="overview" className="pt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-6 lg:col-span-2">
              {record.strengths.length > 0 && (
                <RecordSection title="Demonstrated strengths">
                  {record.strengths.map(c => (
                    <CompetencyRow key={c.key} item={c} onClick={() => { setSelectedComp(c); setActiveTab("competencies"); }} />
                  ))}
                </RecordSection>
              )}

              {record.developmentAreas.length > 0 && (
                <RecordSection
                  title="Areas to develop"
                  description="These competencies have early evidence. More work here would strengthen your record."
                >
                  {record.developmentAreas.map(c => (
                    <CompetencyRow key={c.key} item={c} onClick={() => { setSelectedComp(c); setActiveTab("competencies"); }} />
                  ))}
                </RecordSection>
              )}

              <RecordSection title="Recent evidence">
                {record.recentEvidence.length === 0 ? (
                  <p className="type-body text-muted-foreground">
                    Evidence appears here when your work is reviewed: decisions, pull requests, incidents and reflections.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y">
                    {record.recentEvidence.slice(0, 8).map((e, i) => (
                      <EvidenceRow key={i} item={e} />
                    ))}
                  </div>
                )}
                {record.totalEvidenceCount > 8 && (
                  <Button variant="link" className="w-fit px-0" onClick={() => setActiveTab("evidence")}>
                    View all {record.totalEvidenceCount} evidence items
                  </Button>
                )}
              </RecordSection>
            </div>

            <div className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>At a glance</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2.5">
                  {stats.map(s => (
                    <div key={s.label} className="flex items-center justify-between gap-3">
                      <span className="type-small text-muted-foreground">{s.label}</span>
                      <span className="type-label tabular-nums text-foreground">{s.value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {featured.length > 0 && (
                <Card className="border-primary/30">
                  <CardHeader>
                    <CardTitle>Featured evidence</CardTitle>
                    <CardDescription>The work you chose to highlight.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    {featured.slice(0, 4).map(f => (
                      <div key={f.evidenceId} className="flex flex-col gap-1">
                        <span className="type-small font-medium text-foreground">{f.competencyName}</span>
                        <p className="type-small line-clamp-2 text-muted-foreground">{f.observation}</p>
                        {f.note && <p className="text-[12px] italic text-muted-foreground">{f.note}</p>}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {record.milestones.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Recent milestones</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2.5">
                    {record.milestones.slice(0, 5).map(m => (
                      <div key={m.id} className="flex items-start gap-2">
                        <Badge variant="outline" className="shrink-0">{MILESTONE_LABEL[m.category] ?? humanize(m.category)}</Badge>
                        <p className="type-small text-foreground">{m.label}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Competencies */}
        <TabsContent value="competencies" className="pt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <RecordSection title="All competencies">
              <div className="flex flex-col gap-1">
                {record.allCompetencies.map(c => {
                  const cfg = levelOf(c.currentLevel);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSelectedComp(c)}
                      aria-pressed={selectedComp?.key === c.key}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted",
                        selectedComp?.key === c.key && "bg-accent"
                      )}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="type-small truncate font-medium text-foreground">{c.name}</span>
                        <span className="text-[12px] text-muted-foreground">{cfg.label}</span>
                      </span>
                      <span className="type-small tabular-nums text-muted-foreground">{c.evidenceCount}</span>
                    </button>
                  );
                })}
              </div>
            </RecordSection>

            <div className="lg:col-span-2">
              {selectedComp ? (
                <CompetencyDetail item={selectedComp} />
              ) : (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>Select a competency</EmptyTitle>
                    <EmptyDescription>See the evidence behind its level.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Evidence */}
        <TabsContent value="evidence" className="flex flex-col gap-3 pt-4">
          <p className="type-body text-muted-foreground">
            Every evidence item traces back to engineering work. Feature the ones that best represent what you can do.
          </p>
          {record.featuredEvidence.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Star />
                </EmptyMedia>
                <EmptyTitle>No evidence yet</EmptyTitle>
                <EmptyDescription>Evidence is created when your work is reviewed.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            record.featuredEvidence.map((item) => (
              <EvidenceCard key={item.evidenceId} item={item} onToggleFeature={() => handleFeature(item)} />
            ))
          )}
        </TabsContent>

        {/* Milestones */}
        <TabsContent value="milestones" className="pt-4">
          {record.milestones.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Flag />
                </EmptyMedia>
                <EmptyTitle>No milestones yet</EmptyTitle>
                <EmptyDescription>Complete engineering work to reach your first milestone.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ol className="relative ml-1.5 flex flex-col gap-6 border-l">
              {record.milestones.map((m) => (
                <li key={m.id} className="relative flex flex-col gap-1 pl-6">
                  <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-background" />
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{MILESTONE_LABEL[m.category] ?? humanize(m.category)}</Badge>
                    <span className="type-small text-muted-foreground">
                      {new Date(m.achievedAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                    </span>
                  </div>
                  <p className="type-label text-foreground">{m.label}</p>
                </li>
              ))}
            </ol>
          )}
        </TabsContent>

        {/* Outcomes */}
        <TabsContent value="outcomes" className="flex flex-col gap-3 pt-4">
          {record.outcomes.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No outcomes yet</EmptyTitle>
                <EmptyDescription>Outcomes are generated when one of your architecture decisions is accepted.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Link href="/decisions" className={cn(buttonVariants({ variant: "outline" }))}>
                  Go to decisions
                </Link>
              </EmptyContent>
            </Empty>
          ) : (
            record.outcomes.map(o => {
              const state = o.overallState ? OUTCOME_STATE[o.overallState] : undefined;
              return (
                <Link
                  key={o.outcomeId}
                  href={`/outcomes/${o.outcomeId}`}
                  className="group flex items-start justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm"
                >
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {o.overallState && (
                        <Badge variant={state?.tone ?? "outline"}>{state?.label ?? `${humanize(o.overallState)} outcome`}</Badge>
                      )}
                      <Badge variant={o.hasReflection ? "success" : "alert"}>
                        {o.hasReflection ? "Reflection complete" : "Awaiting reflection"}
                      </Badge>
                    </div>
                    <span className="type-label text-foreground">{o.decisionTitle}</span>
                    {o.revealedAt && (
                      <span className="type-small text-muted-foreground">{new Date(o.revealedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-snappy group-hover:translate-x-0.5" />
                </Link>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function RecordSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

function CompetencyRow({ item, onClick }: { item: CompetencyProfileItem; onClick: () => void }) {
  const cfg = levelOf(item.currentLevel);
  return (
    <button type="button" onClick={onClick} className="group flex w-full flex-col gap-1.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="type-small font-medium text-foreground group-hover:text-link">{item.name}</span>
        <span className="flex items-center gap-2">
          <Badge variant={cfg.tone}>{cfg.label}</Badge>
          <span className="type-small tabular-nums text-muted-foreground">{item.evidenceCount}</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", cfg.bar, cfg.width)} />
      </div>
    </button>
  );
}

function EvidenceRow({ item }: { item: EvidenceTimelineItem }) {
  const level = levelOf(item.level);
  return (
    <div className="flex gap-3 py-2.5">
      <span className={cn("mt-2 size-1.5 shrink-0 rounded-full", level.bar)} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-small text-muted-foreground">
          {item.competencyName && <span className="font-medium text-foreground">{item.competencyName} · </span>}
          {sourceLabel(item.source)} · {new Date(item.createdAt).toLocaleDateString()}
        </span>
        <p className="type-small line-clamp-2 text-foreground">{item.observation}</p>
      </div>
    </div>
  );
}

function EvidenceCard({ item, onToggleFeature }: { item: FeaturedEvidenceItem; onToggleFeature: () => void }) {
  return (
    <div className={cn("flex items-start gap-4 rounded-xl border bg-card p-5", item.featured && "border-primary/40 shadow-xs")}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {item.featured && <Badge>Featured</Badge>}
          <span className="type-small text-muted-foreground">
            {item.competencyName && <span className="font-medium text-foreground">{item.competencyName} · </span>}
            {sourceLabel(item.source)} · {new Date(item.createdAt).toLocaleDateString()}
          </span>
        </div>
        <p className="type-body text-foreground">{item.observation}</p>
        {item.note && <p className="type-small italic text-muted-foreground">{item.note}</p>}
      </div>
      <Button variant={item.featured ? "ghost" : "outline"} size="sm" onClick={onToggleFeature}>
        {item.featured ? "Unfeature" : "Feature"}
      </Button>
    </div>
  );
}

function CompetencyDetail({ item }: { item: CompetencyProfileItem }) {
  const cfg = levelOf(item.currentLevel);
  return (
    <Card>
      <CardHeader>
        <CardDescription>{humanize(item.category)}</CardDescription>
        <CardTitle className="type-h2">{item.name}</CardTitle>
        <CardDescription className="type-body">{item.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", cfg.bar, cfg.width)} />
          </div>
          <Badge variant={cfg.tone}>{cfg.label}</Badge>
          <span className="type-small text-muted-foreground">{item.evidenceCount} evidence</span>
        </div>

        <div className="flex flex-col gap-2">
          <span className="type-label">Evidence ({item.recentEvidence?.length ?? 0})</span>
          {(!item.recentEvidence || item.recentEvidence.length === 0) ? (
            <p className="type-small text-muted-foreground">No evidence recorded yet for this competency.</p>
          ) : (
            item.recentEvidence.map((e, i) => {
              const lvl = levelOf(e.assessmentLevel);
              return (
                <div key={i} className="flex flex-col gap-1.5 rounded-lg bg-muted p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={lvl.tone}>{lvl.label}</Badge>
                    <span className="type-small text-muted-foreground">
                      {sourceLabel(e.source)} · {new Date(e.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="type-body text-foreground">{e.observation}</p>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
