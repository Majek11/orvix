"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronRight, Siren } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { PlanRequiredAlert, isPlanRequired } from "@/components/billing/PlanRequiredAlert";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

interface IncidentScenario {
  id: string;
  companyId: string;
  productId: string;
  title: string;
  incidentType: string;
  severity: "SEV_1" | "SEV_2" | "SEV_3";
  symptoms: string;
  impact: string;
  permanentFixAssignmentId?: string;
  learningObjectives?: string;
}

interface UserIncident {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  status: "CREATED" | "INVESTIGATING" | "IDENTIFIED" | "MITIGATING" | "RESOLVED" | "POSTMORTEM";
  severity: "SEV_1" | "SEV_2" | "SEV_3";
  symptoms: string;
  impact: string;
  resolvedAt?: string;
  createdAt: string;
}

const STATUS_LABEL: Record<UserIncident["status"], string> = {
  CREATED: "Open",
  INVESTIGATING: "Investigating",
  IDENTIFIED: "Cause identified",
  MITIGATING: "Mitigating",
  RESOLVED: "Resolved",
  POSTMORTEM: "Postmortem",
};

const isDone = (status: string) => status === "RESOLVED" || status === "POSTMORTEM";

/** SEV-1 is the most severe, so it gets the destructive treatment; others read as broken (amber). */
function SeverityBadge({ severity }: { severity: string }) {
  return <Badge variant={severity === "SEV_1" ? "destructive" : severity === "SEV_2" ? "alert" : "outline"}>{severity.replace("_", "-")}</Badge>;
}

function StatusBadge({ status }: { status: UserIncident["status"] }) {
  return <Badge variant={isDone(status) ? "success" : "alert"}>{STATUS_LABEL[status] ?? status}</Badge>;
}

const humanise = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function IncidentsPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<IncidentScenario[]>([]);
  const [myIncidents, setMyIncidents] = useState<UserIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingScenarioId, setStartingScenarioId] = useState<string | null>(null);
  const [startError, setStartError] = useState<{ message: string; planRequired: boolean } | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [scenariosData, userIncidentsData] = await Promise.all([
          fetchWithAuth("/incidents/scenarios"),
          fetchWithAuth("/incidents"),
        ]);
        setScenarios(scenariosData || []);
        setMyIncidents(userIncidentsData || []);
      } catch (err) {
        console.error("Failed to load incident data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleStartIncident = async (scenarioId: string) => {
    setStartingScenarioId(scenarioId);
    setStartError(null);
    try {
      const incident = await fetchWithAuth(`/incidents/start/${scenarioId}`, {
        method: "POST",
      });
      router.push(`/incidents/${incident.id}`);
    } catch (err) {
      setStartError({
        message: (err instanceof Error && err.message) || "Couldn't start the incident. Try again.",
        planRequired: isPlanRequired(err),
      });
      setStartingScenarioId(null);
    }
  };

  const header = (
    <PageHeader
      title="Incidents"
      description="Realistic outages, error spikes and regressions. Use the metrics, logs and deploy history to find the cause and restore service."
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  const active = myIncidents.filter((i) => !isDone(i.status));
  const resolved = myIncidents.filter((i) => isDone(i.status));

  return (
    <PageBody>
      {header}
      {startError &&
        (startError.planRequired ? (
          <PlanRequiredAlert message={startError.message} />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{startError.message}</AlertDescription>
          </Alert>
        ))}

      {active.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="type-h3 flex items-center gap-2">
            <span className="size-2 rounded-full bg-alert" aria-hidden="true" />
            In progress
          </h2>
          <ul className="flex flex-col gap-3">
            {active.map((inc) => (
              <li
                key={inc.id}
                className="flex flex-col gap-4 rounded-xl border border-alert/40 bg-card p-5 shadow-xs md:flex-row md:items-center md:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={inc.severity} />
                    <StatusBadge status={inc.status} />
                    <span className="type-small text-muted-foreground">Started {new Date(inc.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <h3 className="type-h3">{inc.scenarioTitle}</h3>
                  <p className="type-small line-clamp-2 text-muted-foreground">{inc.symptoms}</p>
                </div>
                <Link href={`/incidents/${inc.id}`} className={cn(buttonVariants(), "shrink-0")}>
                  Continue investigation
                  <ChevronRight data-icon="inline-end" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="type-h3">Scenarios</h2>
          <p className="type-small text-muted-foreground">
            {scenarios.length} available · {resolved.length} resolved
          </p>
        </div>

        {scenarios.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Siren />
              </EmptyMedia>
              <EmptyTitle>No incident scenarios yet</EmptyTitle>
              <EmptyDescription>Incident scenarios appear here once they are available for your track.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {scenarios.map((scenario) => {
              const activeInc = myIncidents.find((i) => i.scenarioId === scenario.id);
              const isResolved = activeInc ? isDone(activeInc.status) : false;
              const starting = startingScenarioId === scenario.id;

              return (
                <div key={scenario.id} className="flex flex-col justify-between gap-6 rounded-xl border bg-card p-5 shadow-xs">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <SeverityBadge severity={scenario.severity} />
                      <Badge variant="secondary">{humanise(scenario.incidentType)}</Badge>
                    </div>
                    <div className="flex flex-col gap-2">
                      <h3 className="type-h3">{scenario.title}</h3>
                      <p className="type-small line-clamp-3 text-muted-foreground">{scenario.symptoms}</p>
                    </div>
                    <div className="flex flex-col gap-1 rounded-lg bg-muted p-3">
                      <span className="type-label">Impact</span>
                      <span className="type-small line-clamp-2 text-muted-foreground">{scenario.impact}</span>
                    </div>
                  </div>

                  {isResolved && activeInc ? (
                    <Link href={`/incidents/${activeInc.id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                      <CheckCircle2 data-icon="inline-start" className="text-success" />
                      Resolved · view postmortem
                    </Link>
                  ) : (
                    <Button
                      className="w-full"
                      variant={activeInc ? "default" : "secondary"}
                      onClick={() => handleStartIncident(scenario.id)}
                      disabled={starting}
                    >
                      {starting && <Spinner data-icon="inline-start" />}
                      {starting ? "Starting" : activeInc ? "Resume investigation" : "Respond to incident"}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {resolved.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="type-h3">Resolved</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {resolved.map((inc) => (
              <li key={inc.id}>
                <Link
                  href={`/incidents/${inc.id}`}
                  className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-muted"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <StatusBadge status={inc.status} />
                    <div className="flex min-w-0 flex-col">
                      <span className="type-small truncate font-medium">{inc.scenarioTitle}</span>
                      <span className="text-[12px] text-muted-foreground">
                        {inc.resolvedAt ? `Resolved ${new Date(inc.resolvedAt).toLocaleDateString()}` : "Completed"}
                      </span>
                    </div>
                  </div>
                  <span className="type-small flex shrink-0 items-center gap-1 text-link">
                    Postmortem
                    <ChevronRight className="size-3.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PageBody>
  );
}
