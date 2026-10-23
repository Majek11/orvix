"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Columns2, MessageSquare, Send } from "lucide-react";
import { PageBody } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  CREATED: "Open",
  INVESTIGATING: "Investigating",
  IDENTIFIED: "Cause identified",
  MITIGATING: "Mitigating",
  RESOLVED: "Resolved",
  POSTMORTEM: "Postmortem",
};

const HYPOTHESIS_LABEL: Record<string, string> = {
  PROPOSED: "Proposed",
  TESTING: "Testing",
  VALIDATED: "Validated",
  DISCARDED: "Discarded",
};

const LIFECYCLE = ["INVESTIGATING", "MITIGATING", "RESOLVED", "POSTMORTEM"] as const;

const humanise = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function filterLog(content: string, query: string) {
  if (!query.trim()) return content;
  return (
    content
      .split("\n")
      .filter((line) => line.toLowerCase().includes(query.toLowerCase()))
      .join("\n") || `No log lines match "${query}"`
  );
}

/** Logs, metrics and other evidence: dark, monospaced, scrollable. */
function EvidencePane({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <pre className={cn("type-code dark overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-4 text-foreground", className)}>
      {children}
    </pre>
  );
}

interface IncidentEvidence {
  id: string;
  evidenceType: "METRICS" | "LOGS" | "DEPLOYMENT_HISTORY" | "DATABASE_INFO" | "QUEUE_INFO" | "PROVIDER_STATUS";
  title: string;
  content: string;
  sortOrder: number;
}

interface IncidentHypothesis {
  id: string;
  statement: string;
  evidenceReference?: string;
  status: "PROPOSED" | "TESTING" | "VALIDATED" | "DISCARDED";
  createdAt: string;
}

interface IncidentNote {
  id: string;
  content: string;
  authorRole: string;
  createdAt: string;
}

interface IncidentPostmortem {
  id: string;
  summary: string;
  impactSummary: string;
  timelineSummary: string;
  rootCauseSummary: string;
  mitigationSummary: string;
  followUpActions?: string;
  createdAt: string;
}

interface IncidentDetail {
  id: string;
  scenarioId: string;
  companyId: string;
  productId?: string;
  status: "CREATED" | "INVESTIGATING" | "IDENTIFIED" | "MITIGATING" | "RESOLVED" | "POSTMORTEM";
  severity: "SEV_1" | "SEV_2" | "SEV_3";
  symptoms: string;
  impact: string;
  identifiedRootCause?: string;
  chosenMitigation?: string;
  resolvedAt?: string;
  createdAt: string;
  scenarioTitle: string;
  permanentFixAssignmentId?: string;
  // Returned with the incident; there are no separate read endpoints for these.
  hypotheses?: IncidentHypothesis[];
  notes?: IncidentNote[];
  postmortem?: IncidentPostmortem | null;
}

export default function IncidentCommandCenterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [evidenceList, setEvidenceList] = useState<IncidentEvidence[]>([]);
  const [hypotheses, setHypotheses] = useState<IncidentHypothesis[]>([]);
  const [notes, setNotes] = useState<IncidentNote[]>([]);
  const [postmortem, setPostmortem] = useState<IncidentPostmortem | null>(null);
  const [loading, setLoading] = useState(true);

  // UI Active State
  const [activeTab, setActiveTab] = useState<string>("METRICS");
  const [isSplitView, setIsSplitView] = useState(false);
  const [logQuery, setLogQuery] = useState("");
  
  // Forms
  const [newHypothesis, setNewHypothesis] = useState("");
  const [newNote, setNewNote] = useState("");
  const [mitigationInput, setMitigationInput] = useState("");
  const [rootCauseInput, setRootCauseInput] = useState("");
  const [mitigationReasoningInput, setMitigationReasoningInput] = useState("");

  // Postmortem Form
  const [pmSummary, setPmSummary] = useState("");
  const [pmImpact, setPmImpact] = useState("");
  const [pmTimeline, setPmTimeline] = useState("");
  const [pmRootCause, setPmRootCause] = useState("");
  const [pmMitigation, setPmMitigation] = useState("");
  const [pmFollowUp, setPmFollowUp] = useState("");

  // Auto-fill Postmortem from Investigation Evidence & Notes
  const handleAutoFillPostmortem = () => {
    if (!incident) return;
    setPmSummary(`Production outage on ${incident.scenarioTitle}. Symptoms: ${incident.symptoms}`);
    setPmImpact(incident.impact);
    
    const timelineStr = notes
      .map(n => `[${new Date(n.createdAt).toLocaleTimeString()}] ${n.content}`)
      .join("\n");
    setPmTimeline(timelineStr || `Started at ${new Date(incident.createdAt).toLocaleTimeString()}`);
    
    setPmRootCause(incident.identifiedRootCause || "");
    setPmMitigation(incident.chosenMitigation || "");
  };

  // Mentor Chat
  const [mentorQuery, setMentorQuery] = useState("");
  const [mentorMessages, setMentorMessages] = useState<{ role: string; text: string }[]>([
    { role: "mentor", text: "Start with the evidence: what stands out in the logs or metrics? Tell me what you're seeing and I'll help you work out where to look next." }
  ]);
  const [askingMentor, setAskingMentor] = useState(false);

  useEffect(() => {
    async function loadIncidentWorkspace() {
      try {
        const incData: IncidentDetail = await fetchWithAuth(`/incidents/${id}`);
        setIncident(incData);
        setHypotheses(incData.hypotheses ?? []);
        setNotes(incData.notes ?? []);
        setPostmortem(incData.postmortem ?? null);

        const evData: IncidentEvidence[] = await fetchWithAuth(`/incidents/${id}/evidence`);
        setEvidenceList(evData || []);
        if (evData && evData.length > 0) {
          setActiveTab(evData[0].evidenceType);
        }
      } catch (err) {
        console.error("Failed to load incident workspace:", err);
      } finally {
        setLoading(false);
      }
    }

    loadIncidentWorkspace();
  }, [id]);

  const handleAddHypothesis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHypothesis.trim()) return;
    try {
      const created = await fetchWithAuth(`/incidents/${id}/hypotheses`, {
        method: "POST",
        body: JSON.stringify({ statement: newHypothesis.trim() }),
      });
      setHypotheses([created, ...hypotheses]);
      setNewHypothesis("");
    } catch (err) {
      console.error("Failed to create hypothesis:", err);
    }
  };

  const handleUpdateHypothesisStatus = async (hypothesisId: string, status: string) => {
    try {
      const updated = await fetchWithAuth(`/incidents/hypotheses/${hypothesisId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setHypotheses(hypotheses.map(h => (h.id === hypothesisId ? updated : h)));
    } catch (err) {
      console.error("Failed to update hypothesis status:", err);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    try {
      const created = await fetchWithAuth(`/incidents/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ content: newNote.trim() }),
      });
      setNotes([created, ...notes]);
      setNewNote("");
    } catch (err) {
      console.error("Failed to add note:", err);
    }
  };

  const handleProposeMitigation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mitigationInput.trim()) return;
    try {
      const updated = await fetchWithAuth(`/incidents/${id}/mitigate`, {
        method: "POST",
        body: JSON.stringify({ mitigationAction: mitigationInput.trim() }),
      });
      setIncident(updated);
      setMitigationInput("");
    } catch (err) {
      console.error("Failed to propose mitigation:", err);
    }
  };

  const handleResolveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rootCauseInput.trim() || !mitigationReasoningInput.trim()) return;
    try {
      const updated = await fetchWithAuth(`/incidents/${id}/resolve`, {
        method: "POST",
        body: JSON.stringify({
          identifiedRootCause: rootCauseInput.trim(),
          chosenMitigation: mitigationReasoningInput.trim(),
        }),
      });
      setIncident(updated);
    } catch (err) {
      console.error("Failed to resolve incident:", err);
    }
  };

  const handleSubmitPostmortem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await fetchWithAuth(`/incidents/${id}/postmortem`, {
        method: "POST",
        body: JSON.stringify({
          summary: pmSummary,
          impactSummary: pmImpact,
          timelineSummary: pmTimeline,
          rootCauseSummary: pmRootCause,
          mitigationSummary: pmMitigation,
          followUpActions: pmFollowUp,
        }),
      });
      setIncident(updated);
      // The submit response already carries the saved postmortem.
      setPostmortem(updated.postmortem ?? null);
    } catch (err) {
      console.error("Failed to submit postmortem:", err);
    }
  };

  const handleAskMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentorQuery.trim() || askingMentor) return;

    const userText = mentorQuery.trim();
    // The conversation so far (without our own status notes); the mentor keeps no state between questions.
    const history = mentorMessages.filter(m => m.role !== "system");
    setMentorMessages(prev => [...prev, { role: "user", text: userText }]);
    setMentorQuery("");
    setAskingMentor(true);

    try {
      const response = await fetchWithAuth<{ response: string }>(`/mentor/incidents/${id}/ask`, {
        method: "POST",
        body: JSON.stringify({ prompt: userText, history }),
      });
      setMentorMessages(prev => [...prev, { role: "mentor", text: response.response }]);
    } catch (err) {
      setMentorMessages(prev => [
        ...prev,
        { role: "system", text: (err instanceof Error && err.message) || "The mentor couldn't answer just now. Try again." }
      ]);
    } finally {
      setAskingMentor(false);
    }
  };

  if (loading || !incident) {
    return (
      <PageBody>
        <Skeleton className="h-16 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 w-full rounded-xl lg:col-span-8" />
          <Skeleton className="h-96 w-full rounded-xl lg:col-span-4" />
        </div>
      </PageBody>
    );
  }

  const uniqueEvidenceTypes = Array.from(new Set(evidenceList.map(e => e.evidenceType)));
  const currentEvidence = evidenceList.find(e => e.evidenceType === activeTab);
  const isClosed = incident.status === "RESOLVED" || incident.status === "POSTMORTEM";
  const severityVariant = incident.severity === "SEV_1" ? "destructive" : incident.severity === "SEV_2" ? "alert" : "outline";

  return (
    <div className="flex flex-1 flex-col">
      {/* Incident header */}
      <div className="sticky top-14 z-10 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/incidents" className="type-small flex items-center gap-1 text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-3.5" />
                Incidents
              </Link>
              <Badge variant={severityVariant}>{incident.severity.replace("_", "-")}</Badge>
              <Badge variant={isClosed ? "success" : "alert"}>{STATUS_LABEL[incident.status] ?? incident.status}</Badge>
            </div>
            <h1 className="type-h2 break-words">{incident.scenarioTitle}</h1>
          </div>

          {/* Lifecycle: a real sequence */}
          <ol className="flex flex-wrap items-center gap-1.5" aria-label="Incident progress">
            {LIFECYCLE.map((st, idx) => {
              const isCurrent = incident.status === st;
              const isPast =
                (st === "INVESTIGATING" && incident.status !== "INVESTIGATING" && incident.status !== "CREATED") ||
                (st === "MITIGATING" && isClosed) ||
                (st === "RESOLVED" && incident.status === "POSTMORTEM");
              return (
                <li key={st} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "type-small flex items-center gap-1 rounded-full border px-2.5 py-1",
                      isCurrent && "border-primary bg-accent font-medium text-accent-foreground",
                      isPast && "border-success/30 bg-success-soft text-success-foreground",
                      !isCurrent && !isPast && "text-muted-foreground"
                    )}
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    {isPast && <Check className="size-3" />}
                    {STATUS_LABEL[st]}
                  </span>
                  {idx < LIFECYCLE.length - 1 && <ChevronRight className="size-3.5 text-muted-foreground" />}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Investigation */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle>What&apos;s happening</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-lg bg-alert-soft p-4">
                <span className="type-label text-alert-foreground">Symptoms</span>
                <p className="type-small text-foreground">{incident.symptoms}</p>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-muted p-4">
                <span className="type-label">Customer impact</span>
                <p className="type-small text-foreground">{incident.impact}</p>
              </div>
            </CardContent>
          </Card>

          {/* Evidence explorer */}
          <Card className="gap-0 overflow-hidden py-0">
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
              <span className="type-label">Evidence</span>
              <Button variant={isSplitView ? "secondary" : "outline"} size="sm" onClick={() => setIsSplitView(!isSplitView)} aria-pressed={isSplitView}>
                <Columns2 data-icon="inline-start" />
                {isSplitView ? "Single view" : "Metrics and logs side by side"}
              </Button>
            </div>

            {!isSplitView && uniqueEvidenceTypes.length > 0 && (
              <div className="flex overflow-x-auto border-b px-2" role="tablist">
                {uniqueEvidenceTypes.map(type => (
                  <button
                    key={type}
                    role="tab"
                    aria-selected={activeTab === type}
                    onClick={() => setActiveTab(type)}
                    className={cn(
                      "type-small whitespace-nowrap border-b-2 px-3 py-2.5 transition-colors",
                      activeTab === type ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {humanise(type)}
                  </button>
                ))}
              </div>
            )}

            <div className="p-4">
              {isSplitView ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <span className="type-label">Metrics</span>
                    <EvidencePane className="h-80">
                      {evidenceList.find(e => e.evidenceType === "METRICS")?.content || "No metrics for this incident."}
                    </EvidencePane>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-label">Logs</span>
                      <Input
                        value={logQuery}
                        onChange={e => setLogQuery(e.target.value)}
                        placeholder="Filter logs"
                        aria-label="Filter logs"
                        className="h-8 max-w-48"
                      />
                    </div>
                    <EvidencePane className="h-80">
                      {filterLog(evidenceList.find(e => e.evidenceType === "LOGS")?.content || "", logQuery)}
                    </EvidencePane>
                  </div>
                </div>
              ) : currentEvidence ? (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="type-h3">{currentEvidence.title}</h3>
                    {currentEvidence.evidenceType === "LOGS" && (
                      <Input
                        value={logQuery}
                        onChange={e => setLogQuery(e.target.value)}
                        placeholder="Filter logs"
                        aria-label="Filter logs"
                        className="h-8 max-w-56"
                      />
                    )}
                  </div>
                  <EvidencePane className="max-h-96">
                    {currentEvidence.evidenceType === "LOGS" ? filterLog(currentEvidence.content, logQuery) : currentEvidence.content}
                  </EvidencePane>
                </div>
              ) : (
                <p className="type-small py-8 text-center text-muted-foreground">No evidence has been collected for this incident yet.</p>
              )}
            </div>
          </Card>

          {/* Hypotheses */}
          <Card>
            <CardHeader>
              <CardTitle>Hypotheses</CardTitle>
              <CardDescription>Write down what you think is wrong, then test it against the evidence.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form onSubmit={handleAddHypothesis} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={newHypothesis}
                  onChange={e => setNewHypothesis(e.target.value)}
                  placeholder="Stripe read timeouts are exhausting the worker threads"
                  aria-label="New hypothesis"
                  className="flex-1"
                />
                <Button type="submit">Add hypothesis</Button>
              </form>

              {hypotheses.length === 0 ? (
                <p className="type-small rounded-lg border border-dashed p-4 text-center text-muted-foreground">
                  No hypotheses yet. Start with your first guess.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {hypotheses.map(hyp => (
                    <li key={hyp.id} className="flex flex-col gap-3 rounded-lg border bg-surface p-3 md:flex-row md:items-center md:justify-between">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="type-small font-medium">{hyp.statement}</span>
                        <span className="text-[12px] text-muted-foreground">Logged {new Date(hyp.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <div className="flex flex-wrap gap-1" role="group" aria-label="Hypothesis status">
                        {["PROPOSED", "TESTING", "VALIDATED", "DISCARDED"].map(st => (
                          <Button
                            key={st}
                            size="xs"
                            variant={hyp.status === st ? (st === "DISCARDED" ? "destructive" : "default") : "outline"}
                            aria-pressed={hyp.status === st}
                            onClick={() => handleUpdateHypothesisStatus(hyp.id, st)}
                          >
                            {HYPOTHESIS_LABEL[st]}
                          </Button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Mitigation and resolution */}
          {!isClosed && (
            <Card>
              <CardHeader>
                <CardTitle>Mitigate and resolve</CardTitle>
                <CardDescription>Relieve customer impact first, then confirm the root cause before you resolve.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <form onSubmit={handleProposeMitigation} className="flex flex-col gap-3 rounded-lg border p-4">
                  <Field>
                    <FieldLabel htmlFor="mitigation">1. Immediate mitigation</FieldLabel>
                    <Input
                      id="mitigation"
                      value={mitigationInput}
                      onChange={e => setMitigationInput(e.target.value)}
                      placeholder="Roll back deployment v2.4.1 to restore the provider timeout defaults"
                    />
                  </Field>
                  <Button type="submit" variant="secondary" className="self-start">
                    Apply mitigation
                  </Button>
                </form>

                <form onSubmit={handleResolveIncident} className="flex flex-col gap-3 rounded-lg border p-4">
                  <span className="type-label">2. Confirm the root cause and resolve</span>
                  <Field>
                    <FieldLabel htmlFor="root-cause">Root cause</FieldLabel>
                    <Textarea
                      id="root-cause"
                      value={rootCauseInput}
                      onChange={e => setRootCauseInput(e.target.value)}
                      rows={2}
                      placeholder="Why did production fail?"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="mitigation-reasoning">Why the mitigation worked</FieldLabel>
                    <Textarea
                      id="mitigation-reasoning"
                      value={mitigationReasoningInput}
                      onChange={e => setMitigationReasoningInput(e.target.value)}
                      rows={2}
                      placeholder="Explain how it relieved the impact"
                    />
                  </Field>
                  <Button type="submit" className="self-start">
                    <Check data-icon="inline-start" />
                    Resolve incident
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Postmortem */}
          {isClosed && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <CardTitle>Postmortem</CardTitle>
                    <CardDescription>Capture what you learned and link it to the permanent fix.</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {!postmortem && (
                      <Button type="button" variant="outline" size="sm" onClick={handleAutoFillPostmortem}>
                        Fill from investigation notes
                      </Button>
                    )}
                    <Badge variant="success">Service restored</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {postmortem ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
                      <span className="type-label">Summary</span>
                      <p className="type-small">{postmortem.summary}</p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
                        <span className="type-label">Impact and timeline</span>
                        <p className="type-small">{postmortem.impactSummary}</p>
                        <p className="type-small whitespace-pre-wrap text-muted-foreground">{postmortem.timelineSummary}</p>
                      </div>
                      <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
                        <span className="type-label">Root cause and mitigation</span>
                        <p className="type-small">{postmortem.rootCauseSummary}</p>
                        <p className="type-small text-muted-foreground">{postmortem.mitigationSummary}</p>
                      </div>
                    </div>
                    {postmortem.followUpActions && (
                      <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
                        <span className="type-label">Follow-up actions</span>
                        <p className="type-small whitespace-pre-wrap">{postmortem.followUpActions}</p>
                      </div>
                    )}

                    {incident.permanentFixAssignmentId && (
                      <div className="flex flex-col items-start justify-between gap-4 rounded-xl border bg-accent p-5 md:flex-row md:items-center">
                        <div className="flex flex-col gap-1">
                          <span className="type-label text-accent-foreground">Follow-up work</span>
                          <span className="type-small text-accent-foreground">Implement the permanent fix and open a pull request.</span>
                        </div>
                        <Link href="/journey/workspace" className={cn(buttonVariants(), "shrink-0")}>
                          Open workspace
                          <ChevronRight data-icon="inline-end" />
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitPostmortem} className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="pm-summary">Summary</FieldLabel>
                        <Textarea id="pm-summary" value={pmSummary} onChange={e => setPmSummary(e.target.value)} rows={3} required placeholder="What happened during this incident?" />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="pm-impact">Customer and system impact</FieldLabel>
                        <Textarea id="pm-impact" value={pmImpact} onChange={e => setPmImpact(e.target.value)} rows={3} required placeholder="Who and what was affected?" />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="pm-timeline">Timeline</FieldLabel>
                        <Textarea id="pm-timeline" value={pmTimeline} onChange={e => setPmTimeline(e.target.value)} rows={3} required placeholder="14:03 deploy, 14:07 latency rises…" />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="pm-root-cause">Root cause</FieldLabel>
                        <Textarea id="pm-root-cause" value={pmRootCause} onChange={e => setPmRootCause(e.target.value)} rows={3} required placeholder="Why did the defect happen?" />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="pm-mitigation">Mitigation</FieldLabel>
                        <Textarea id="pm-mitigation" value={pmMitigation} onChange={e => setPmMitigation(e.target.value)} rows={3} required placeholder="How was customer impact reduced?" />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="pm-follow-up">Action items</FieldLabel>
                        <Textarea id="pm-follow-up" value={pmFollowUp} onChange={e => setPmFollowUp(e.target.value)} rows={3} placeholder="What changes prevent this from happening again? Give each an owner." />
                      </Field>
                    </div>
                    <Button type="submit" size="lg" className="self-start">
                      Submit postmortem
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Mentor and on-call log */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <Card className="h-[480px] gap-0 py-0">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <MessageSquare className="size-4 text-muted-foreground" />
              <span className="type-label">AI mentor</span>
            </div>
            <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4">
              {mentorMessages.map((msg, i) => (
                <div
                  key={i}
                  className={cn(
                    "type-small flex flex-col gap-1 whitespace-pre-wrap rounded-lg p-3",
                    msg.role === "user" && "ml-6 bg-primary text-primary-foreground",
                    msg.role === "mentor" && "mr-4 border bg-surface",
                    msg.role === "system" && "border border-dashed text-muted-foreground"
                  )}
                >
                  {msg.role !== "system" && (
                    <span className="text-[11px] font-medium opacity-70">{msg.role === "user" ? "You" : "Mentor"}</span>
                  )}
                  {msg.text}
                </div>
              ))}
              {askingMentor && (
                <span className="type-small flex items-center gap-2 text-muted-foreground">
                  <Spinner /> Thinking
                </span>
              )}
            </div>
            <form onSubmit={handleAskMentor} className="flex gap-2 border-t p-3">
              <Input
                value={mentorQuery}
                onChange={e => setMentorQuery(e.target.value)}
                placeholder="What are you seeing? What's your theory?"
                aria-label="Ask the mentor"
                maxLength={4000}
                className="flex-1"
              />
              <Button type="submit" size="icon" disabled={askingMentor || !mentorQuery.trim()} aria-label="Send">
                <Send />
              </Button>
            </form>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>On-call log</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form onSubmit={handleAddNote} className="flex flex-col gap-2">
                <Textarea
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  rows={2}
                  placeholder="An observation, a trace ID or a decision"
                  aria-label="New on-call note"
                />
                <Button type="submit" variant="secondary">
                  Add note
                </Button>
              </form>
              {notes.length === 0 ? (
                <p className="type-small py-2 text-center text-muted-foreground">No notes yet.</p>
              ) : (
                <ul className="flex max-h-[300px] flex-col gap-2 overflow-y-auto">
                  {notes.map(note => (
                    <li key={note.id} className="flex flex-col gap-1 rounded-lg border bg-surface p-3">
                      <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                        <span>{humanise(note.authorRole)}</span>
                        <span>{new Date(note.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="type-small">{note.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
