"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Sparkles, X } from "lucide-react";
import {
  fetchCompetencyProfile,
  fetchProgressionStatus,
  fetchDevelopmentAreas,
  fetchRecommendedWork,
  EngineerCompetencyProfile,
  ProgressionStatusResponse,
  DevelopmentAreaResponse,
  WorkRecommendationResponse,
  CompetencyProfileItem,
  CompetencyAssessmentLevel
} from "@/lib/competencyApi";

import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { CompetencyRadarChart } from "./CompetencyRadarChart";

type Tab = "overview" | "strengths" | "development" | "matrix" | "recommendations";

const LEVEL_BADGE: Record<string, { label: string; variant: "success" | "default" | "alert" | "secondary" | "outline" }> = {
  STRONG: { label: "Strong", variant: "success" },
  CAPABLE: { label: "Capable", variant: "default" },
  DEVELOPING: { label: "Developing", variant: "alert" },
  INTRODUCED: { label: "Introduced", variant: "secondary" },
};

function LevelBadge({ level }: { level: CompetencyAssessmentLevel }) {
  const config = LEVEL_BADGE[level] ?? { label: "Not observed", variant: "outline" as const };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

function humanize(value: string) {
  const text = String(value).replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Requirement({ done, title, detail }: { done: boolean; title: string; detail: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <CheckCircle2 className={cn("mt-0.5 size-4 shrink-0", done ? "text-success" : "text-muted-foreground/40")} />
      <div className="flex flex-col gap-0.5">
        <span className="type-small font-medium text-foreground">{title}</span>
        <span className="type-small text-muted-foreground">{detail}</span>
      </div>
    </div>
  );
}

export default function EngineeringProfileDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<EngineerCompetencyProfile | null>(null);
  const [progression, setProgression] = useState<ProgressionStatusResponse | null>(null);
  const [devAreas, setDevAreas] = useState<DevelopmentAreaResponse | null>(null);
  const [recommendations, setRecommendations] = useState<WorkRecommendationResponse | null>(null);
  
  const [activeTab, setActiveTab] = useState<'overview' | 'strengths' | 'development' | 'matrix' | 'recommendations'>('overview');
  const [selectedCompetency, setSelectedCompetency] = useState<CompetencyProfileItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profData, progData, devData, recData] = await Promise.all([
        fetchCompetencyProfile(),
        fetchProgressionStatus(),
        fetchDevelopmentAreas(),
        fetchRecommendedWork()
      ]);
      setProfile(profData);
      setProgression(progData);
      setDevAreas(devData);
      setRecommendations(recData);
    } catch (err) {
      console.error("Failed to load engineering competency profile:", err);
      setError((err instanceof Error && err.message) || "Failed to load competency profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial load; loading already starts true, so no synchronous state reset is needed here.
    Promise.all([fetchCompetencyProfile(), fetchProgressionStatus(), fetchDevelopmentAreas(), fetchRecommendedWork()])
      .then(([profData, progData, devData, recData]) => {
        setProfile(profData);
        setProgression(progData);
        setDevAreas(devData);
        setRecommendations(recData);
      })
      .catch((err) => {
        console.error("Failed to load engineering competency profile:", err);
        setError((err instanceof Error && err.message) || "Failed to load competency profile.");
      })
      .finally(() => setLoading(false));
  }, []);

  const header = (
    <PageHeader title="Competencies" description="Your level, the evidence behind it and what counts toward the next one." />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <Skeleton className="h-40 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  if (error || !profile || !progression) {
    return (
      <PageBody>
        {header}
        <Alert variant="destructive">
          <AlertTitle>Your competency profile could not load</AlertTitle>
          <AlertDescription>{error || "Unable to retrieve your progression."}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={loadData}>
              Try again
            </Button>
          </AlertAction>
        </Alert>
      </PageBody>
    );
  }

  const nextReqs = progression.nextLevelRequirements;
  const capablePercentage = nextReqs
    ? Math.min(100, Math.round((nextReqs.currentCapableCompetencies / (nextReqs.requiredCapableCompetencies || 1)) * 100))
    : 100;
  const recommendationCount = recommendations?.recommendations.length || 0;

  const metrics = [
    { label: "Demonstrated strengths", value: profile.demonstratedStrengths.length },
    { label: "Development areas", value: profile.developmentAreas.length },
    { label: "Review observations", value: profile.totalEvidenceCount },
    { label: "Competencies tracked", value: profile.allCompetencies.length },
  ];

  return (
    <PageBody>
      {header}

      {/* Level and promotion progress */}
      <Card>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
            <div className="flex flex-col gap-2">
              <Badge variant="secondary" className="w-fit">
                Level {progression.rankOrder} of 4
              </Badge>
              <h2 className="type-h1">{progression.currentTitle}</h2>
              <p className="type-body max-w-2xl text-muted-foreground">{progression.description}</p>
            </div>
            <div className="flex flex-col gap-2.5 rounded-lg border bg-surface p-4 md:min-w-[300px]">
              <div className="flex items-center justify-between">
                <span className="type-label">Promotion progress</span>
                <span className="type-label tabular-nums">{capablePercentage}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${capablePercentage}%` }} />
              </div>
              {nextReqs ? (
                <p className="type-small text-muted-foreground">
                  Next: <span className="font-medium text-foreground">{nextReqs.nextLevelTitle}</span> ({nextReqs.currentCapableCompetencies} of {nextReqs.requiredCapableCompetencies} competencies at Capable)
                </p>
              ) : (
                <p className="type-small text-muted-foreground">You are at the highest level.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {metrics.map((m) => (
              <div key={m.label} className="flex flex-col gap-1 rounded-lg border p-4">
                <span className="type-small text-muted-foreground">{m.label}</span>
                <span className="type-h2 tabular-nums">{m.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as Tab)}>
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="strengths">Strengths ({profile.demonstratedStrengths.length})</TabsTrigger>
            <TabsTrigger value="development">Development ({profile.developmentAreas.length})</TabsTrigger>
            <TabsTrigger value="matrix">All competencies</TabsTrigger>
            <TabsTrigger value="recommendations">Recommended work ({recommendationCount})</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview */}
        <TabsContent value="overview" className="pt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-6 lg:col-span-2">
              <CompetencyRadarChart competencies={profile.allCompetencies} />

              <Card>
                <CardHeader>
                  <CardTitle>Demonstrated strengths</CardTitle>
                  <CardDescription>Competencies shown at Capable or above in reviews.</CardDescription>
                </CardHeader>
                <CardContent>
                  {profile.demonstratedStrengths.length === 0 ? (
                    <p className="type-body text-muted-foreground">
                      Nothing at Capable yet. Complete reviewed work to build evidence.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {profile.demonstratedStrengths.slice(0, 4).map((comp) => (
                        <div key={comp.key} className="flex flex-col gap-2 rounded-lg border p-4">
                          <div className="flex items-start justify-between gap-2">
                            <span className="type-label text-foreground">{comp.name}</span>
                            <LevelBadge level={comp.currentLevel} />
                          </div>
                          <p className="type-small line-clamp-2 text-muted-foreground">{comp.description}</p>
                          <span className="type-small text-muted-foreground">
                            {humanize(comp.category)} · {comp.evidenceCount} evidence
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
                {profile.demonstratedStrengths.length > 4 && (
                  <CardFooter>
                    <Button variant="link" className="px-0" onClick={() => setActiveTab("strengths")}>
                      View all {profile.demonstratedStrengths.length}
                    </Button>
                  </CardFooter>
                )}
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Development areas</CardTitle>
                  <CardDescription>Where recent reviews say you have room to grow.</CardDescription>
                </CardHeader>
                <CardContent>
                  {profile.developmentAreas.length === 0 ? (
                    <p className="type-body text-muted-foreground">No development concerns in your recent reviews.</p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {profile.developmentAreas.map((comp) => (
                        <div key={comp.key} className="flex flex-col gap-2 rounded-lg border p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="type-label text-foreground">{comp.name}</span>
                            <LevelBadge level={comp.currentLevel} />
                          </div>
                          {comp.recentEvidence.length > 0 && (
                            <p className="type-small rounded-md bg-alert-soft p-2.5 text-alert-foreground">
                              &ldquo;{comp.recentEvidence[0].observation}&rdquo;
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
                {profile.developmentAreas.length > 0 && (
                  <CardFooter>
                    <Button variant="link" className="px-0" onClick={() => setActiveTab("development")}>
                      View observations
                    </Button>
                  </CardFooter>
                )}
              </Card>
            </div>

            <div className="flex flex-col gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>To reach the next level</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {nextReqs ? (
                    <>
                      <Requirement
                        done={nextReqs.currentCapableCompetencies >= nextReqs.requiredCapableCompetencies}
                        title={`Show ${nextReqs.requiredCapableCompetencies} competencies at Capable`}
                        detail={`${nextReqs.currentCapableCompetencies} of ${nextReqs.requiredCapableCompetencies} so far`}
                      />
                      <Requirement
                        done={nextReqs.currentTotalEvidence >= nextReqs.requiredTotalEvidence}
                        title={`Collect ${nextReqs.requiredTotalEvidence} review evidence items`}
                        detail={`${nextReqs.currentTotalEvidence} of ${nextReqs.requiredTotalEvidence} so far`}
                      />
                    </>
                  ) : (
                    <p className="type-body text-muted-foreground">You have reached the highest level.</p>
                  )}
                </CardContent>
              </Card>

              {recommendations && recommendations.recommendations.length > 0 && (
                <Card className="border-primary/30">
                  <CardHeader>
                    <CardDescription>Recommended next</CardDescription>
                    <CardTitle>{recommendations.recommendations[0].title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="type-small line-clamp-3 text-muted-foreground">{recommendations.recommendations[0].rationale}</p>
                  </CardContent>
                  <CardFooter>
                    <Button className="w-full" onClick={() => router.push("/journey/simulation")}>
                      Start this work
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  </CardFooter>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Strengths */}
        <TabsContent value="strengths" className="pt-4">
          {profile.demonstratedStrengths.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No strengths yet</EmptyTitle>
                <EmptyDescription>Competencies reach this list once reviews mark them Capable or Strong.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {profile.demonstratedStrengths.map((comp) => (
                <Card key={comp.key}>
                  <CardHeader>
                    <CardTitle>{comp.name}</CardTitle>
                    <CardDescription>{humanize(comp.category)}</CardDescription>
                    <CardAction>
                      <LevelBadge level={comp.currentLevel} />
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="type-small text-muted-foreground">{comp.description}</p>
                    {comp.recentEvidence.length > 0 && (
                      <div className="flex flex-col gap-2 border-t pt-3">
                        <span className="type-label">Review observations ({comp.recentEvidence.length})</span>
                        {comp.recentEvidence.map((ev) => (
                          <div key={ev.id} className="flex flex-col gap-1 rounded-md bg-muted p-3">
                            <p className="type-small text-foreground">&ldquo;{ev.observation}&rdquo;</p>
                            <span className="text-[12px] text-muted-foreground">
                              {new Date(ev.createdAt).toLocaleDateString()} · {humanize(ev.source)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Development */}
        <TabsContent value="development" className="flex flex-col gap-4 pt-4">
          {devAreas && devAreas.developmentAreas.length > 0 ? (
            devAreas.developmentAreas.map((item) => (
              <Card key={item.competencyKey}>
                <CardHeader>
                  <CardTitle>{item.competencyName}</CardTitle>
                  <CardDescription className="type-body">{item.reason}</CardDescription>
                  <CardAction>
                    <LevelBadge level={item.currentLevel} />
                  </CardAction>
                </CardHeader>
                {item.recentObservations.length > 0 && (
                  <CardContent className="flex flex-col gap-2">
                    <span className="type-label">Specific observations</span>
                    {item.recentObservations.map((obs, idx) => (
                      <p key={idx} className="type-small rounded-md bg-alert-soft p-3 text-alert-foreground">
                        &ldquo;{obs}&rdquo;
                      </p>
                    ))}
                  </CardContent>
                )}
              </Card>
            ))
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No development areas</EmptyTitle>
                <EmptyDescription>Recent reviews have not flagged anything to work on.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </TabsContent>

        {/* All competencies */}
        <TabsContent value="matrix" className="flex flex-col gap-4 pt-4">
          <p className="type-body text-muted-foreground">
            {profile.allCompetencies.length} engineering competencies. Select one to see its evidence.
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {profile.allCompetencies.map((comp) => (
              <button
                key={comp.key}
                type="button"
                onClick={() => setSelectedCompetency(comp)}
                aria-pressed={selectedCompetency?.key === comp.key}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border bg-card p-4 text-left transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm",
                  selectedCompetency?.key === comp.key && "border-primary ring-2 ring-ring/20"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="type-label text-foreground">{comp.name}</span>
                  <LevelBadge level={comp.currentLevel} />
                </div>
                <p className="type-small line-clamp-2 text-muted-foreground">{comp.description}</p>
                <span className="type-small text-muted-foreground">
                  {humanize(comp.category)} · {comp.evidenceCount} observations
                </span>
              </button>
            ))}
          </div>

          {selectedCompetency && (
            <Card>
              <CardHeader>
                <CardTitle className="type-h3">{selectedCompetency.name}</CardTitle>
                <CardDescription>{selectedCompetency.description}</CardDescription>
                <CardAction>
                  <Button variant="ghost" size="icon-sm" onClick={() => setSelectedCompetency(null)} aria-label="Close details">
                    <X />
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <span className="type-label">Evidence ({selectedCompetency.recentEvidence.length})</span>
                {selectedCompetency.recentEvidence.length === 0 ? (
                  <p className="type-small text-muted-foreground">No review evidence for this competency yet.</p>
                ) : (
                  selectedCompetency.recentEvidence.map((ev) => (
                    <div key={ev.id} className="flex flex-col gap-1 rounded-md bg-muted p-3">
                      <div className="flex items-center justify-between gap-2">
                        <LevelBadge level={ev.assessmentLevel} />
                        <span className="text-[12px] text-muted-foreground">{new Date(ev.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="type-small text-foreground">&ldquo;{ev.observation}&rdquo;</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Recommended work */}
        <TabsContent value="recommendations" className="flex flex-col gap-4 pt-4">
          {recommendations && (
            <Alert>
              <Sparkles />
              <AlertTitle>Why this work</AlertTitle>
              <AlertDescription>{recommendations.rationaleSummary}</AlertDescription>
            </Alert>
          )}
          {recommendationCount === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No recommended work yet</EmptyTitle>
                <EmptyDescription>Recommendations appear once you have review evidence.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {recommendations?.recommendations.map((item) => (
                <Card key={item.assignmentId}>
                  <CardHeader>
                    <CardDescription>
                      {humanize(item.difficulty)} · {item.estimatedMinutes} min
                    </CardDescription>
                    <CardTitle>{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <Badge variant="outline" className="w-fit">
                      Builds {item.targetCompetencyName}
                    </Badge>
                    <p className="type-small line-clamp-3 text-muted-foreground">{item.description}</p>
                    <div className="flex flex-col gap-1 rounded-md bg-muted p-3">
                      <span className="type-small font-medium text-foreground">Why this assignment</span>
                      <p className="type-small text-muted-foreground">{item.rationale}</p>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button className="w-full" onClick={() => router.push("/journey/simulation")}>
                      Start assignment
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}
