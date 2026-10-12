"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, FileText, Plus, Scale } from "lucide-react";
import {
  fetchScenario, fetchMyDecisionForScenario,
  proposeDecision, submitForReview,
  DecisionScenario, ArchitectureDecision, Alternative,
} from "@/lib/decisionApi";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type BadgeVariant = "secondary" | "alert" | "success" | "destructive" | "outline";

const STATUS_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  PROPOSED: { label: "Draft", variant: "secondary" },
  UNDER_REVIEW: { label: "Under review", variant: "alert" },
  ACCEPTED: { label: "Accepted", variant: "success" },
  REJECTED: { label: "Rejected", variant: "destructive" },
  SUPERSEDED: { label: "Superseded", variant: "outline" },
};

const OUTCOME_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  QUESTION: { label: "Question", variant: "secondary" },
  CONCERN: { label: "Concern", variant: "alert" },
  APPROVED: { label: "Approved", variant: "success" },
  CLARIFICATION_REQUESTED: { label: "Clarification needed", variant: "alert" },
  REJECTED: { label: "Rejected", variant: "destructive" },
};

/** Turns an enum like TRADE_OFF into "Trade off". */
function humanize(value: string) {
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type Tab = "context" | "workspace" | "adr";

export default function DecisionWorkspacePage() {
  const { scenarioId } = useParams<{ scenarioId: string }>();
  const router = useRouter();

  const [scenario, setScenario] = useState<DecisionScenario | null>(null);
  const [existingDecision, setExistingDecision] = useState<ArchitectureDecision | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("context");

  const [form, setForm] = useState({
    title: "", context: "", problem: "", decision: "",
    rationale: "", tradeOffs: "", risks: "", consequences: "",
  });
  const [alternatives, setAlternatives] = useState<Alternative[]>([
    { name: "", description: "", pros: "", cons: "", reasonRejected: "" },
  ]);

  useEffect(() => {
    async function load() {
      try {
        const s = await fetchScenario(scenarioId);
        setScenario(s);
        if (s.hasUserDecision) {
          const d = await fetchMyDecisionForScenario(scenarioId);
          setExistingDecision(d);
          setForm({
            title: d.title, context: d.context, problem: d.problem,
            decision: d.decision, rationale: d.rationale,
            tradeOffs: d.tradeOffs || "", risks: d.risks || "",
            consequences: d.consequences || "",
          });
          if (d.alternatives.length) setAlternatives(d.alternatives);
        } else {
          setForm(f => ({ ...f, title: s.title, problem: s.problem }));
        }
      } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
      finally { setLoading(false); }
    }
    load();
  }, [scenarioId]);

  const handleSave = async () => {
    if (!form.decision.trim() || !form.rationale.trim()) {
      setError("Decision and rationale are required.");
      return;
    }
    setSaving(true); setError("");
    try {
      const saved = await proposeDecision(scenarioId, {
        ...form,
        alternatives: alternatives.filter(a => a.name.trim()),
      });
      setExistingDecision(saved);
      setActiveTab("adr");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };

  const handleSubmitReview = async () => {
    if (!existingDecision) return;
    setSaving(true);
    try {
      const updated = await submitForReview(existingDecision.id);
      setExistingDecision(updated);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };

  const addAlternative = () =>
    setAlternatives(a => [...a, { name: "", description: "", pros: "", cons: "", reasonRejected: "" }]);

  const updateAlt = (i: number, field: keyof Alternative, val: string) =>
    setAlternatives(a => a.map((alt, idx) => idx === i ? { ...alt, [field]: val } : alt));

  if (loading) {
    return (
      <PageBody>
        <Skeleton className="h-24 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </PageBody>
    );
  }
  if (!scenario) {
    return (
      <PageBody>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Scale />
            </EmptyMedia>
            <EmptyTitle>This scenario could not be loaded</EmptyTitle>
            <EmptyDescription>{error || "It may have been removed, or you may not have access to it."}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => router.push("/decisions")}>
              Back to decisions
            </Button>
          </EmptyContent>
        </Empty>
      </PageBody>
    );
  }

  const parsedOptions: { id: string; label: string; summary: string }[] =
    scenario.decisionOptions ? JSON.parse(scenario.decisionOptions) : [];

  const statusCfg = existingDecision ? STATUS_CONFIG[existingDecision.status] : null;

  return (
    <PageBody>
      <PageHeader
        title={scenario.title}
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{humanize(scenario.category)}</Badge>
            <Badge variant="outline">{humanize(scenario.difficulty)}</Badge>
            {statusCfg && <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>}
          </span>
        }
        actions={
          <Button variant="ghost" onClick={() => router.push("/decisions")}>
            <ArrowLeft data-icon="inline-start" />
            All decisions
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="context">Scenario</TabsTrigger>
          <TabsTrigger value="workspace">Your decision</TabsTrigger>
          <TabsTrigger value="adr">Decision record</TabsTrigger>
        </TabsList>

        {/* Scenario context */}
        <TabsContent value="context" className="pt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-4 lg:col-span-2">
              <ContextSection title="Business context">{scenario.businessContext}</ContextSection>
              <ContextSection title="Engineering context">{scenario.engineeringContext}</ContextSection>
              <ContextSection title="The problem" highlight>{scenario.problem}</ContextSection>
              {scenario.currentArchitecture && (
                <div className="dark flex flex-col gap-3 rounded-xl border bg-card p-5 text-card-foreground">
                  <span className="type-label text-muted-foreground">Current architecture</span>
                  <pre className="type-code whitespace-pre-wrap text-success-foreground">{scenario.currentArchitecture}</pre>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <ConstraintsCard constraints={scenario.constraints} />
              {scenario.availableEvidence && (
                <Card>
                  <CardHeader>
                    <CardTitle>Available evidence</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="type-code whitespace-pre-wrap text-foreground">{scenario.availableEvidence}</p>
                  </CardContent>
                </Card>
              )}
              {parsedOptions.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Suggested options</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    {parsedOptions.map((opt) => (
                      <div key={opt.id} className="rounded-lg border bg-muted p-3">
                        <p className="type-label text-foreground">{opt.label}</p>
                        <p className="type-small mt-0.5 text-muted-foreground">{opt.summary}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
              <Button size="lg" onClick={() => setActiveTab("workspace")}>
                Start your decision
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* Decision workspace */}
        <TabsContent value="workspace" className="pt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Your architecture decision record</CardTitle>
                  <CardDescription>Decision and rationale are required. Everything else makes the record stronger.</CardDescription>
                </CardHeader>
                <CardContent>
                  <FieldGroup>
                    <FormField id="adr-title" label="Title" hint="A short name for this decision">
                      <Input id="adr-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Introduce Redis idempotency layer" />
                    </FormField>
                    <FormField id="adr-decision" label="Your decision" hint="State clearly what you have decided to do">
                      <Textarea id="adr-decision" rows={3} value={form.decision} onChange={(e) => setForm((f) => ({ ...f, decision: e.target.value }))} placeholder="We will introduce Redis-based idempotency caching at the API gateway layer..." />
                    </FormField>
                    <FormField id="adr-rationale" label="Rationale" hint="Why did you make this decision? Cite constraints and evidence.">
                      <Textarea id="adr-rationale" rows={4} value={form.rationale} onChange={(e) => setForm((f) => ({ ...f, rationale: e.target.value }))} placeholder="Current DB lock wait is 280ms. By moving idempotency checks to Redis..." />
                    </FormField>
                    <FormField id="adr-tradeoffs" label="Trade-offs" hint="What are you gaining and giving up?">
                      <Textarea id="adr-tradeoffs" rows={3} value={form.tradeOffs} onChange={(e) => setForm((f) => ({ ...f, tradeOffs: e.target.value }))} placeholder={"+ Higher throughput at payment acceptance tier\n- Redis becomes a dependency; needs HA config\n- Operational complexity increases..."} />
                    </FormField>
                    <FormField id="adr-risks" label="Risks" hint="What could go wrong? How do you mitigate it?">
                      <Textarea id="adr-risks" rows={3} value={form.risks} onChange={(e) => setForm((f) => ({ ...f, risks: e.target.value }))} placeholder="Redis failure would prevent idempotency checks. Mitigation: fallback to DB check on cache miss..." />
                    </FormField>
                    <FormField id="adr-consequences" label="Consequences" hint="What must change as a result of this decision?">
                      <Textarea id="adr-consequences" rows={2} value={form.consequences} onChange={(e) => setForm((f) => ({ ...f, consequences: e.target.value }))} placeholder="Settlement worker must read from Redis before processing. Monitoring for Redis hit rate required..." />
                    </FormField>
                  </FieldGroup>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Alternatives considered</CardTitle>
                  <CardDescription>Show the options you weighed and why you rejected them.</CardDescription>
                  <CardAction>
                    <Button variant="outline" size="sm" onClick={addAlternative}>
                      <Plus data-icon="inline-start" />
                      Add alternative
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {alternatives.map((alt, i) => (
                    <div key={i} className="flex flex-col gap-3 rounded-lg border bg-muted p-4">
                      <Input aria-label={`Alternative ${i + 1} name`} placeholder="Option name" value={alt.name} onChange={(e) => updateAlt(i, "name", e.target.value)} />
                      <Textarea aria-label={`Alternative ${i + 1} description`} rows={2} placeholder="Brief description" value={alt.description} onChange={(e) => updateAlt(i, "description", e.target.value)} />
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Textarea aria-label={`Alternative ${i + 1} pros`} rows={2} placeholder="Pros" value={alt.pros || ""} onChange={(e) => updateAlt(i, "pros", e.target.value)} />
                        <Textarea aria-label={`Alternative ${i + 1} cons`} rows={2} placeholder="Cons" value={alt.cons || ""} onChange={(e) => updateAlt(i, "cons", e.target.value)} />
                      </div>
                      <Textarea aria-label={`Alternative ${i + 1} reason rejected`} rows={2} placeholder="Why rejected?" value={alt.reasonRejected || ""} onChange={(e) => updateAlt(i, "reasonRejected", e.target.value)} />
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button size="lg" className="flex-1" onClick={handleSave} disabled={saving}>
                  {saving && <Spinner data-icon="inline-start" />}
                  {saving ? "Saving" : existingDecision ? "Update record" : "Save draft"}
                </Button>
                {existingDecision && existingDecision.status === "PROPOSED" && (
                  <Button size="lg" variant="outline" onClick={handleSubmitReview} disabled={saving}>
                    Submit for review
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <ConstraintsCard constraints={scenario.constraints} />
              {scenario.availableEvidence && (
                <Card>
                  <CardHeader>
                    <CardTitle>Evidence</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="type-code whitespace-pre-wrap text-foreground">{scenario.availableEvidence}</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Decision record */}
        <TabsContent value="adr" className="pt-4">
          {existingDecision ? (
            <AdrView decision={existingDecision} onSubmitReview={handleSubmitReview} saving={saving} />
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText />
                </EmptyMedia>
                <EmptyTitle>No decision record yet</EmptyTitle>
                <EmptyDescription>Write your decision and save a draft to see the record here.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => setActiveTab("workspace")}>Write your decision</Button>
              </EmptyContent>
            </Empty>
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}

function ContextSection({ title, children, highlight }: { title: string; children: React.ReactNode; highlight?: boolean }) {
  return (
    <section className={cn("flex flex-col gap-2 rounded-xl border p-5", highlight ? "border-primary/25 bg-accent" : "bg-card")}>
      <h2 className={cn("type-label", highlight ? "text-accent-foreground" : "text-muted-foreground")}>{title}</h2>
      <p className="type-body whitespace-pre-wrap text-foreground">{children}</p>
    </section>
  );
}

function ConstraintsCard({ constraints }: { constraints: string }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-alert/30 bg-alert-soft p-5">
      <h2 className="type-label text-alert-foreground">Hard constraints</h2>
      <p className="type-small whitespace-pre-wrap text-foreground">{constraints}</p>
    </section>
  );
}

function FormField({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );
}

function AdrView({ decision, onSubmitReview, saving }: {
  decision: ArchitectureDecision;
  onSubmitReview: () => void;
  saving: boolean;
}) {
  const st = STATUS_CONFIG[decision.status];

  const sections = [
    { label: "Context", val: decision.context },
    { label: "Problem statement", val: decision.problem },
    { label: "Decision", val: decision.decision, highlight: true },
    { label: "Rationale", val: decision.rationale },
    { label: "Trade-offs", val: decision.tradeOffs },
    { label: "Risks", val: decision.risks },
    { label: "Consequences", val: decision.consequences },
  ].filter((x) => x.val);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="flex flex-col gap-4 lg:col-span-2">
        <Card>
          <CardHeader>
            {decision.adrNumber && (
              <span className="type-code text-muted-foreground">ADR-{String(decision.adrNumber).padStart(3, "0")}</span>
            )}
            <CardTitle className="type-h3">{decision.title}</CardTitle>
            {st && (
              <CardAction>
                <Badge variant={st.variant}>{st.label}</Badge>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {sections.map((x) => (
              <div key={x.label} className={cn("flex flex-col gap-1.5 rounded-lg border p-4", x.highlight ? "border-primary/25 bg-accent" : "bg-muted")}>
                <span className={cn("type-label", x.highlight ? "text-accent-foreground" : "text-muted-foreground")}>{x.label}</span>
                <p className="type-body whitespace-pre-wrap text-foreground">{x.val}</p>
              </div>
            ))}

            {decision.alternatives.length > 0 && (
              <div className="flex flex-col gap-3 pt-2">
                <span className="type-label text-muted-foreground">Alternatives considered</span>
                {decision.alternatives.map((alt) => (
                  <div key={alt.id} className="flex flex-col gap-1.5 rounded-lg border bg-card p-4">
                    <p className="type-label text-foreground">{alt.name}</p>
                    <p className="type-small text-muted-foreground">{alt.description}</p>
                    {alt.pros && (
                      <p className="type-small text-success-foreground">
                        <span className="font-medium">Pros: </span>
                        {alt.pros}
                      </p>
                    )}
                    {alt.cons && (
                      <p className="type-small text-destructive">
                        <span className="font-medium">Cons: </span>
                        {alt.cons}
                      </p>
                    )}
                    {alt.reasonRejected && <p className="type-small text-muted-foreground">Rejected because: {alt.reasonRejected}</p>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {decision.status === "PROPOSED" && (
          <Button size="lg" onClick={onSubmitReview} disabled={saving}>
            {saving && <Spinner data-icon="inline-start" />}
            {saving ? "Submitting" : "Submit for review"}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Review thread</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {decision.reviews.length === 0 ? (
              <p className="type-small text-muted-foreground">
                {decision.status === "PROPOSED" ? "Submit the record to start the review." : "No reviews yet."}
              </p>
            ) : (
              decision.reviews.map((r) => {
                const cfg = OUTCOME_CONFIG[r.outcome] ?? { label: humanize(r.outcome), variant: "secondary" as BadgeVariant };
                return (
                  <div key={r.id} className="flex flex-col gap-1.5 rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={cfg.variant}>{cfg.label}</Badge>
                      <span className="type-small text-muted-foreground">{new Date(r.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="type-small text-foreground">{r.comment}</p>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="type-small flex flex-col gap-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Submitted</span>
              <span>{new Date(decision.submittedAt).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Updated</span>
              <span>{new Date(decision.updatedAt).toLocaleDateString()}</span>
            </div>
            {decision.resolvedAt && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Resolved</span>
                <span>{new Date(decision.resolvedAt).toLocaleDateString()}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
