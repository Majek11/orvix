"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronRight, FileText, Scale } from "lucide-react";
import { fetchScenarios, fetchMyDecisions, DecisionScenario, ArchitectureDecision } from "@/lib/decisionApi";
import { fetchWithAuth } from "@/lib/api";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const CATEGORY_LABEL: Record<string, string> = {
  ARCHITECTURE: "Architecture",
  TRADE_OFF: "Trade-off",
  LEADERSHIP: "Leadership",
  RELIABILITY: "Reliability",
  SECURITY: "Security",
};

const DIFFICULTY_LABEL: Record<string, string> = {
  JUNIOR: "Junior",
  INTERMEDIATE: "Intermediate",
  SENIOR: "Senior",
  PRINCIPAL: "Principal",
};

type BadgeVariant = "secondary" | "alert" | "success" | "destructive" | "outline";

const STATUS_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  PROPOSED: { label: "Draft", variant: "secondary" },
  UNDER_REVIEW: { label: "Under review", variant: "alert" },
  ACCEPTED: { label: "Accepted", variant: "success" },
  REJECTED: { label: "Rejected", variant: "destructive" },
  SUPERSEDED: { label: "Superseded", variant: "outline" },
};

/** Turns an enum like FINANCIAL_SERVICES into "Financial services". */
function humanize(value: string) {
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function DecisionsPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<DecisionScenario[]>([]);
  const [myDecisions, setMyDecisions] = useState<ArchitectureDecision[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"scenarios" | "my_adrs">("scenarios");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [company] = await Promise.all([
          fetchWithAuth("/company").catch(() => null),
        ]);
        const cId = company?.id ?? null;

        const [s, d] = await Promise.all([
          fetchScenarios(cId ?? undefined),
          fetchMyDecisions(),
        ]);
        setScenarios(s);
        setMyDecisions(d);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const header = (
    <PageHeader
      title="Decisions"
      description="Make architecture decisions under real constraints, defend the trade-offs and get them reviewed. Pick a scenario and file a decision record."
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[84px] rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[220px] rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  const categories = [...new Set(scenarios.map((s) => s.category))];
  const filteredScenarios = categoryFilter ? scenarios.filter((s) => s.category === categoryFilter) : scenarios;

  const stats = [
    { label: "Scenarios available", value: scenarios.length },
    { label: "Your decisions", value: myDecisions.length },
    { label: "Under review", value: myDecisions.filter((d) => d.status === "UNDER_REVIEW").length },
    { label: "Accepted", value: myDecisions.filter((d) => d.status === "ACCEPTED").length },
  ];

  return (
    <PageBody>
      {header}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1 rounded-xl border bg-card p-4 shadow-xs">
            <span className="type-h2 text-foreground">{s.value}</span>
            <span className="type-small text-muted-foreground">{s.label}</span>
          </div>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "scenarios" | "my_adrs")}>
        <TabsList>
          <TabsTrigger value="scenarios">Scenarios</TabsTrigger>
          <TabsTrigger value="my_adrs">Your decision records</TabsTrigger>
        </TabsList>

        <TabsContent value="scenarios" className="flex flex-col gap-6 pt-4">
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
              <Button size="sm" variant={!categoryFilter ? "default" : "outline"} onClick={() => setCategoryFilter(null)}>
                All
              </Button>
              {categories.map((c) => (
                <Button key={c} size="sm" variant={categoryFilter === c ? "default" : "outline"} onClick={() => setCategoryFilter(c)}>
                  {CATEGORY_LABEL[c] ?? humanize(c)}
                </Button>
              ))}
            </div>
          )}

          {filteredScenarios.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Scale />
                </EmptyMedia>
                <EmptyTitle>{scenarios.length === 0 ? "No decision scenarios yet" : "No scenarios in this category"}</EmptyTitle>
                <EmptyDescription>
                  {scenarios.length === 0
                    ? "Decision scenarios appear here once your company has them."
                    : "Choose another category or show all scenarios."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredScenarios.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => router.push(`/decisions/${scenario.id}`)}
                  className="group flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 text-left shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">{CATEGORY_LABEL[scenario.category] ?? humanize(scenario.category)}</Badge>
                      <Badge variant="outline">{DIFFICULTY_LABEL[scenario.difficulty] ?? humanize(scenario.difficulty)}</Badge>
                      {scenario.hasUserDecision && (
                        <Badge variant="success">
                          <CheckCircle2 data-icon="inline-start" />
                          Record filed
                        </Badge>
                      )}
                    </div>
                    <h2 className="type-h3 text-foreground">{scenario.title}</h2>
                    <p className="type-small line-clamp-3 text-muted-foreground">{scenario.problem}</p>
                    {scenario.industry && <span className="type-small text-muted-foreground">{humanize(scenario.industry)}</span>}
                  </div>
                  <div className="flex items-center justify-between border-t pt-3">
                    <span className="type-small text-muted-foreground">
                      {scenario.currentArchitecture ? "Architecture included" : "Open-ended"}
                    </span>
                    <span className="type-small flex items-center gap-1 font-medium text-link">
                      {scenario.hasUserDecision ? "View record" : "Start decision"}
                      <ChevronRight className="size-3.5 transition-transform duration-150 ease-snappy group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="my_adrs" className="flex flex-col gap-3 pt-4">
          {myDecisions.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText />
                </EmptyMedia>
                <EmptyTitle>No decision records yet</EmptyTitle>
                <EmptyDescription>Pick a scenario and file your first architecture decision record.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={() => setActiveTab("scenarios")}>
                  Browse scenarios
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            myDecisions.map((d) => {
              const st = STATUS_CONFIG[d.status] ?? { label: humanize(d.status), variant: "secondary" as BadgeVariant };
              return (
                <Link
                  key={d.id}
                  href={`/decisions/${d.scenarioId}`}
                  className="group flex items-start justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {d.adrNumber && (
                        <span className="type-code text-muted-foreground">ADR-{String(d.adrNumber).padStart(3, "0")}</span>
                      )}
                      <Badge variant={st.variant}>{st.label}</Badge>
                      {d.reviews.length > 0 && (
                        <span className="type-small text-muted-foreground">
                          {d.reviews.length} review{d.reviews.length !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    <h3 className="type-h3 truncate text-foreground">{d.title}</h3>
                    <p className="type-small line-clamp-2 text-muted-foreground">{d.decision}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="type-small text-muted-foreground">{new Date(d.submittedAt).toLocaleDateString()}</span>
                    <ChevronRight className="size-4 text-muted-foreground transition-transform duration-150 ease-snappy group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}
