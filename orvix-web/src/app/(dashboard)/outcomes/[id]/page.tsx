"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Info, TrendingUp } from "lucide-react";
import { fetchOutcome, submitReflection, submitFollowUp, EngineeringOutcome, ObservedMetric, SecondaryEffect, SubmitReflectionRequest } from "@/lib/outcomeApi";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type BadgeVariant = "secondary" | "alert" | "success" | "destructive" | "outline";

const STATE_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  POSITIVE: { label: "Positive outcome", variant: "success" },
  NEGATIVE: { label: "Negative outcome", variant: "destructive" },
  MIXED: { label: "Mixed outcome", variant: "alert" },
  NEUTRAL: { label: "Neutral outcome", variant: "secondary" },
  UNKNOWN: { label: "Outcome unknown", variant: "outline" },
};

const METRIC_STATE: Record<string, { label: string; icon: typeof ArrowUp; tone: string; variant: BadgeVariant }> = {
  SUCCESS: { label: "Improved", icon: ArrowUp, tone: "text-success-foreground", variant: "success" },
  NEGATIVE: { label: "Worsened", icon: ArrowDown, tone: "text-destructive", variant: "destructive" },
  EXPECTED: { label: "As expected", icon: ArrowRight, tone: "text-muted-foreground", variant: "secondary" },
};

const SECONDARY_STATE: Record<string, { surface: string; dot: string }> = {
  POSITIVE: { surface: "border-success/30 bg-success-soft", dot: "bg-success" },
  NEGATIVE: { surface: "border-destructive/30 bg-destructive/10", dot: "bg-destructive" },
  MIXED: { surface: "border-alert/30 bg-alert-soft", dot: "bg-alert" },
};

const DECIDE_SAME_LABEL: Record<string, string> = { YES: "Yes", PARTIALLY: "Partially", NO: "No" };

function humanize(value: string) {
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

type Tab = "overview" | "metrics" | "reflect" | "followup";

export default function OutcomeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [outcome, setOutcome] = useState<EngineeringOutcome | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const [form, setForm] = useState<SubmitReflectionRequest>({
    whatWentAsExpected: "",
    whatSurprisedYou: "",
    wrongAssumption: "",
    underestimatedTradeOff: "",
    wouldDecideSame: "YES",
    whatWouldChange: "",
  });

  const [followUpRationale, setFollowUpRationale] = useState("");
  const [followUpProposedChange, setFollowUpProposedChange] = useState("");

  useEffect(() => {
    fetchOutcome(id)
      .then(o => {
        setOutcome(o);
        if (o.reflection) {
          setForm({
            whatWentAsExpected:    o.reflection.whatWentAsExpected,
            whatSurprisedYou:      o.reflection.whatSurprisedYou,
            wrongAssumption:       o.reflection.wrongAssumption,
            underestimatedTradeOff: o.reflection.underestimatedTradeOff,
            wouldDecideSame:       o.reflection.wouldDecideSame as "YES" | "NO" | "PARTIALLY",
            whatWouldChange:       o.reflection.whatWouldChange,
          });
        }
        if (o.followUpNote) {
          const parts = o.followUpNote.split(" | Proposed Revision: ");
          setFollowUpRationale(parts[0] || "");
          setFollowUpProposedChange(parts[1] || "");
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleReflect = async () => {
    const missing = !form.whatWentAsExpected || !form.whatSurprisedYou ||
                    !form.wrongAssumption || !form.underestimatedTradeOff || !form.whatWouldChange;
    if (missing) { setError("Answer every reflection question before submitting."); return; }
    setSaving(true); setError("");
    try {
      const updated = await submitReflection(id, form);
      setOutcome(updated);
      setActiveTab("overview");
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  const handleFollowUpSubmit = async () => {
    if (!followUpRationale || !followUpProposedChange) {
      setError("Fill in both the reason and the proposed change.");
      return;
    }
    setSaving(true); setError("");
    try {
      const updated = await submitFollowUp(id, {
        rationale: followUpRationale,
        proposedChange: followUpProposedChange,
      });
      setOutcome(updated);
      setActiveTab("overview");
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  if (loading) {
    return (
      <PageBody>
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </PageBody>
    );
  }
  if (!outcome) {
    return (
      <PageBody>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TrendingUp />
            </EmptyMedia>
            <EmptyTitle>This outcome could not be loaded</EmptyTitle>
            <EmptyDescription>{error || "It may have been removed, or you may not have access to it."}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => router.push("/outcomes")}>
              Back to outcomes
            </Button>
          </EmptyContent>
        </Empty>
      </PageBody>
    );
  }

  const metrics: ObservedMetric[] = outcome.observedMetrics ? JSON.parse(outcome.observedMetrics) : [];
  const effects: SecondaryEffect[] = outcome.secondaryEffects ? JSON.parse(outcome.secondaryEffects) : [];
  const state = outcome.overallState ? STATE_CONFIG[outcome.overallState] : null;

  const reflectionQuestions = [
    { field: "whatWentAsExpected", label: "What went as expected?", hint: "Which outcomes matched your prediction?" },
    { field: "whatSurprisedYou", label: "What surprised you?", hint: "Which consequence did you not anticipate?" },
    { field: "wrongAssumption", label: "Which assumption was wrong?", hint: "What did you believe that turned out to be incorrect?" },
    { field: "underestimatedTradeOff", label: "Which trade-off mattered more than expected?", hint: "What cost or complexity proved larger than you projected?" },
    { field: "whatWouldChange", label: "What would you change?", hint: "If you could revise the decision, what specifically would differ?" },
  ] as const;

  return (
    <PageBody>
      <PageHeader
        title={outcome.decisionTitle}
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            {state && <Badge variant={state.variant}>{state.label}</Badge>}
            {outcome.status === "COMPLETE" && <Badge variant="success">Reflection complete</Badge>}
            <span className="type-small text-muted-foreground">{outcome.scenarioTitle}</span>
          </span>
        }
        actions={
          <Button variant="ghost" onClick={() => router.push("/outcomes")}>
            <ArrowLeft data-icon="inline-start" />
            All outcomes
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
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="overview">What happened</TabsTrigger>
          <TabsTrigger value="metrics">Expected vs observed</TabsTrigger>
          <TabsTrigger value="reflect">{outcome.reflection ? "Reflection" : "Reflect"}</TabsTrigger>
          <TabsTrigger value="followup">{outcome.followUpNote ? "Follow-up" : "Propose a revision"}</TabsTrigger>
        </TabsList>

        {/* What happened */}
        <TabsContent value="overview" className="flex flex-col gap-6 pt-4">
          <Card>
            <CardHeader>
              <CardTitle>What was implemented</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="type-body text-foreground">{outcome.implementationDescription}</p>
            </CardContent>
          </Card>

          {metrics.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-label text-muted-foreground">Observed metrics</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {metrics.map((m, i) => {
                  const ms = METRIC_STATE[m.observedState] || METRIC_STATE.EXPECTED;
                  const Icon = ms.icon;
                  return (
                    <div key={i} className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs">
                      <span className="type-label text-foreground">{m.metric}</span>
                      <div className="flex items-end gap-3">
                        <div className="type-small flex flex-col text-muted-foreground">
                          <span>
                            {m.beforeValue} {m.unit}
                          </span>
                          <span className="text-[12px]">before</span>
                        </div>
                        <Icon className={cn("mb-1 size-4", ms.tone)} />
                        <span className={cn("type-h3", ms.tone)}>
                          {m.afterValue} <span className="type-small">{m.unit}</span>
                        </span>
                      </div>
                      <Badge variant={ms.variant} className="w-fit">
                        {ms.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {effects.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-label text-muted-foreground">Unintended consequences</h2>
              <div className="flex flex-col gap-3">
                {effects.map((e, i) => {
                  const se = SECONDARY_STATE[e.state] ?? { surface: "bg-muted", dot: "bg-muted-foreground" };
                  return (
                    <div key={i} className={cn("flex items-start gap-3 rounded-xl border p-4", se.surface)}>
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", se.dot)} />
                      <div className="flex flex-col gap-1">
                        <p className="type-label text-foreground">{e.title}</p>
                        <p className="type-small text-foreground">{e.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {outcome.reflection && (
            <section className="flex flex-col gap-4 rounded-xl border border-primary/25 bg-accent p-5">
              <h2 className="type-label text-accent-foreground">Your reflection</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ReflField label="What went as expected" value={outcome.reflection.whatWentAsExpected} />
                <ReflField label="What surprised you" value={outcome.reflection.whatSurprisedYou} />
                <ReflField label="Wrong assumption" value={outcome.reflection.wrongAssumption} />
                <ReflField label="Underestimated trade-off" value={outcome.reflection.underestimatedTradeOff} />
                <ReflField
                  label="Would decide the same?"
                  value={DECIDE_SAME_LABEL[outcome.reflection.wouldDecideSame] ?? humanize(outcome.reflection.wouldDecideSame)}
                />
                <ReflField label="What you would change" value={outcome.reflection.whatWouldChange} />
              </div>
            </section>
          )}

          {outcome.status !== "COMPLETE" && (
            <Button size="lg" onClick={() => setActiveTab("reflect")}>
              Write your reflection
              <ArrowRight data-icon="inline-end" />
            </Button>
          )}
        </TabsContent>

        {/* Expected vs observed */}
        <TabsContent value="metrics" className="flex flex-col gap-4 pt-4">
          <p className="type-body text-muted-foreground">
            The metrics your decision was expected to influence, and what actually happened. Notice where reality matched and where
            it diverged.
          </p>
          {metrics.length === 0 && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No metrics recorded</EmptyTitle>
                <EmptyDescription>This outcome has no measured metrics to compare.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {metrics.map((m, i) => {
            const ms = METRIC_STATE[m.observedState] || METRIC_STATE.EXPECTED;
            const Icon = ms.icon;
            const direction =
              m.expectedDirection === "LOWER" ? "Should decrease" : m.expectedDirection === "HIGHER" ? "Should increase" : "Should stay constant";
            return (
              <Card key={i}>
                <CardHeader>
                  <CardTitle>{m.metric}</CardTitle>
                  {m.outcomeType && <CardDescription>{humanize(m.outcomeType)}</CardDescription>}
                </CardHeader>
                <CardContent className="grid grid-cols-3 gap-3 text-center">
                  <div className="flex flex-col gap-0.5 rounded-lg bg-muted p-3">
                    <span className="type-small text-muted-foreground">Before</span>
                    <span className="type-h3 text-foreground">{m.beforeValue}</span>
                    <span className="type-small text-muted-foreground">{m.unit}</span>
                  </div>
                  <div className="flex flex-col items-center justify-center gap-1">
                    <Icon className={cn("size-5", ms.tone)} />
                    <span className="type-small text-muted-foreground">{direction}</span>
                  </div>
                  <div
                    className={cn(
                      "flex flex-col gap-0.5 rounded-lg p-3",
                      m.observedState === "SUCCESS" ? "bg-success-soft" : m.observedState === "NEGATIVE" ? "bg-destructive/10" : "bg-muted"
                    )}
                  >
                    <span className="type-small text-muted-foreground">After</span>
                    <span className={cn("type-h3", ms.tone)}>{m.afterValue}</span>
                    <span className="type-small text-muted-foreground">{m.unit}</span>
                  </div>
                  <div className="col-span-3">
                    <Badge variant={ms.variant}>{ms.label}</Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* Reflection */}
        <TabsContent value="reflect" className="flex flex-col gap-6 pt-4">
          <Alert>
            <Info />
            <AlertTitle>Reflection matters</AlertTitle>
            <AlertDescription>
              The goal is not to judge whether your decision was right. It is to read the consequences accurately, find your wrong
              assumptions and think clearly about what you would do differently.
            </AlertDescription>
          </Alert>

          <Card>
            <CardContent>
              <FieldGroup>
                {reflectionQuestions.map((q) => (
                  <Field key={q.field}>
                    <FieldLabel htmlFor={`refl-${q.field}`}>{q.label}</FieldLabel>
                    <Textarea
                      id={`refl-${q.field}`}
                      rows={3}
                      value={form[q.field]}
                      disabled={!!outcome.reflection}
                      onChange={(e) => setForm((f) => ({ ...f, [q.field]: e.target.value }))}
                      placeholder="Keep it concise and specific"
                    />
                    <FieldDescription>{q.hint}</FieldDescription>
                  </Field>
                ))}

                <Field>
                  <FieldLabel>Would you make the same decision again?</FieldLabel>
                  <div className="flex gap-2" role="radiogroup" aria-label="Would you make the same decision again?">
                    {(["YES", "PARTIALLY", "NO"] as const).map((v) => (
                      <Button
                        key={v}
                        role="radio"
                        aria-checked={form.wouldDecideSame === v}
                        className="flex-1"
                        variant={form.wouldDecideSame === v ? "default" : "outline"}
                        disabled={!!outcome.reflection}
                        onClick={() => setForm((f) => ({ ...f, wouldDecideSame: v }))}
                      >
                        {DECIDE_SAME_LABEL[v]}
                      </Button>
                    ))}
                  </div>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          {!outcome.reflection && (
            <Button size="lg" onClick={handleReflect} disabled={saving}>
              {saving && <Spinner data-icon="inline-start" />}
              {saving ? "Submitting" : "Submit reflection"}
            </Button>
          )}
        </TabsContent>

        {/* Follow-up */}
        <TabsContent value="followup" className="flex flex-col gap-6 pt-4">
          <Alert>
            <Info />
            <AlertTitle>Adapt the decision</AlertTitle>
            <AlertDescription>
              If the consequences show the decision is no longer right or needs refinement, propose a follow-up revision or supersede
              the original decision.
            </AlertDescription>
          </Alert>

          <Card>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="followup-rationale">Why is a follow-up or reversal necessary?</FieldLabel>
                  <Textarea
                    id="followup-rationale"
                    rows={3}
                    disabled={!!outcome.followUpNote}
                    value={followUpRationale}
                    onChange={(e) => setFollowUpRationale(e.target.value)}
                    placeholder="E.g. operational complexity and eventual consistency lag exceed acceptable thresholds"
                  />
                  <FieldDescription>Summarise the metrics or unexpected trade-offs that drive this revision.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="followup-change">What is the proposed architectural change?</FieldLabel>
                  <Textarea
                    id="followup-change"
                    rows={3}
                    disabled={!!outcome.followUpNote}
                    value={followUpProposedChange}
                    onChange={(e) => setFollowUpProposedChange(e.target.value)}
                    placeholder="E.g. introduce a synchronous fallback path with dead-letter queue replay tooling"
                  />
                  <FieldDescription>Specify the new decision, rollback strategy or mitigation plan.</FieldDescription>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          {outcome.followUpNote ? (
            <div className="flex flex-col gap-2 rounded-xl border border-success/30 bg-success-soft p-4">
              <p className="type-label text-success-foreground">Follow-up logged</p>
              <p className="type-small text-foreground">{outcome.followUpNote}</p>
              <Button variant="link" className="h-auto w-fit px-0" onClick={() => router.push(outcome.decisionScenarioId ? `/decisions/${outcome.decisionScenarioId}` : "/decisions")}>
                Go to the decision record
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button onClick={handleFollowUpSubmit} disabled={saving}>
                {saving && <Spinner data-icon="inline-start" />}
                {saving ? "Saving" : "Log follow-up"}
              </Button>
              <Button variant="ghost" onClick={() => router.push(outcome.decisionScenarioId ? `/decisions/${outcome.decisionScenarioId}` : "/decisions")}>
                Draft a superseding decision
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}

function ReflField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="type-small font-medium text-accent-foreground">{label}</span>
      <p className="type-small text-foreground">{value}</p>
    </div>
  );
}
