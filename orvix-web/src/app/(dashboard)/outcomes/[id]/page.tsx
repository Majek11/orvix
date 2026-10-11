"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchOutcome, submitReflection, submitFollowUp, EngineeringOutcome, ObservedMetric, SecondaryEffect, SubmitReflectionRequest, SubmitFollowUpRequest } from "@/lib/outcomeApi";

const STATE_COLOR: Record<string, string> = {
  POSITIVE: "text-emerald-600",
  NEGATIVE: "text-rose-600",
  MIXED:    "text-amber-600",
  NEUTRAL:  "text-gray-500",
  UNKNOWN:  "text-gray-400",
};

const METRIC_STATE: Record<string, { label: string; arrow: string; color: string }> = {
  SUCCESS:  { label: "Improved",  arrow: "↑", color: "text-emerald-600" },
  NEGATIVE: { label: "Worsened",  arrow: "↓", color: "text-rose-600" },
  EXPECTED: { label: "As Expected", arrow: "→", color: "text-gray-500" },
};

const SECONDARY_STATE: Record<string, string> = {
  POSITIVE: "border-emerald-200 bg-emerald-50",
  NEGATIVE: "border-rose-200 bg-rose-50",
  MIXED:    "border-amber-200 bg-amber-50",
};

const SECONDARY_DOT: Record<string, string> = {
  POSITIVE: "bg-emerald-500",
  NEGATIVE: "bg-rose-500",
  MIXED:    "bg-amber-500",
};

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
    if (missing) { setError("Please complete all reflection fields."); return; }
    setSaving(true); setError("");
    try {
      const updated = await submitReflection(id, form);
      setOutcome(updated);
      setActiveTab("overview");
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const handleFollowUpSubmit = async () => {
    if (!followUpRationale || !followUpProposedChange) {
      setError("Please fill out both the rationale and proposed architecture change.");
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
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-xs font-mono font-extrabold text-gray-400 uppercase tracking-widest animate-pulse">Loading outcome...</div>
    </div>
  );
  if (!outcome) return null;

  const metrics: ObservedMetric[] = outcome.observedMetrics ? JSON.parse(outcome.observedMetrics) : [];
  const effects: SecondaryEffect[] = outcome.secondaryEffects ? JSON.parse(outcome.secondaryEffects) : [];

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview",  label: "What Happened" },
    { id: "metrics",   label: "Expected vs Observed" },
    { id: "reflect",   label: outcome.reflection ? "Reflection" : "Reflect Now" },
    { id: "followup",  label: outcome.followUpNote ? "Follow-Up Action" : "Propose Revision" },
  ];

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Header */}
      <div className="mb-6 border-b border-gray-200 pb-6">
        <button onClick={() => router.push("/outcomes")}
          className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 hover:text-[#266DF0] mb-2 block">
          ← Engineering Outcomes
        </button>
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Consequence Analysis
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 mb-2">{outcome.decisionTitle}</h1>
        <div className="flex items-center gap-2 flex-wrap">
          {outcome.overallState && (
            <span className={`text-sm font-bold font-mono ${STATE_COLOR[outcome.overallState]}`}>
              {outcome.overallState} outcome
            </span>
          )}
          <span className="text-gray-300">·</span>
          <span className="text-xs font-mono text-gray-400">{outcome.scenarioTitle}</span>
          {outcome.status === "COMPLETE" && (
            <>
              <span className="text-gray-300">·</span>
              <span className="text-xs font-mono text-emerald-600 font-bold">Reflection complete</span>
            </>
          )}
        </div>
      </div>

      {/* Tab Nav */}
      <div className="flex bg-white border border-gray-200 rounded-xl p-1.5 gap-1 mb-6 font-mono w-fit shadow-xs">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === t.id ? "bg-[#266DF0] text-white shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg">{error}</div>}

      {/* ── OVERVIEW ── */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">What Was Implemented</p>
            <p className="text-sm text-gray-800 leading-relaxed">{outcome.implementationDescription}</p>
          </div>

          {/* Metric summary cards */}
          {metrics.length > 0 && (
            <div>
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">Observed Metrics</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {metrics.map((m, i) => {
                  const ms = METRIC_STATE[m.observedState] || METRIC_STATE.EXPECTED;
                  const isDown = m.expectedDirection === "LOWER";
                  const improved = (isDown && m.observedState === "SUCCESS") || (!isDown && m.observedState === "SUCCESS");
                  return (
                    <div key={i} className="bg-white border border-gray-200 rounded-xl p-4">
                      <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-2">{m.metric}</p>
                      <div className="flex items-end gap-3">
                        <div className="text-xs text-gray-400 font-mono">
                          <div>{m.beforeValue} {m.unit}</div>
                          <div className="text-[10px]">before</div>
                        </div>
                        <div className={`text-lg font-bold font-mono ${ms.color}`}>{ms.arrow}</div>
                        <div className={`font-mono font-extrabold text-xl ${ms.color}`}>
                          {m.afterValue} <span className="text-sm font-normal">{m.unit}</span>
                        </div>
                      </div>
                      <div className={`mt-2 text-[10px] font-mono font-extrabold uppercase tracking-wider ${ms.color}`}>
                        {ms.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Secondary effects */}
          {effects.length > 0 && (
            <div>
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">Unintended Consequences</p>
              <div className="space-y-3">
                {effects.map((e, i) => (
                  <div key={i} className={`border rounded-xl p-4 ${SECONDARY_STATE[e.state] || "border-gray-200 bg-gray-50"}`}>
                    <div className="flex items-start gap-2">
                      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${SECONDARY_DOT[e.state] || "bg-gray-400"}`} />
                      <div>
                        <p className="text-sm font-bold text-gray-900 mb-1">{e.title}</p>
                        <p className="text-xs text-gray-700 leading-relaxed">{e.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reflection summary if complete */}
          {outcome.reflection && (
            <div className="bg-[#266DF0]/5 border border-[#266DF0]/20 rounded-xl p-5">
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-3">Your Reflection</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <ReflField label="What went as expected" value={outcome.reflection.whatWentAsExpected} />
                <ReflField label="What surprised you" value={outcome.reflection.whatSurprisedYou} />
                <ReflField label="Wrong assumption" value={outcome.reflection.wrongAssumption} />
                <ReflField label="Underestimated trade-off" value={outcome.reflection.underestimatedTradeOff} />
                <ReflField label="Would decide the same?" value={outcome.reflection.wouldDecideSame} />
                <ReflField label="What you would change" value={outcome.reflection.whatWouldChange} />
              </div>
            </div>
          )}

          {outcome.status !== "COMPLETE" && (
            <button onClick={() => setActiveTab("reflect")}
              className="w-full bg-[#266DF0] text-white py-3 rounded-xl text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors shadow-xs">
              Submit Your Reflection →
            </button>
          )}
        </div>
      )}

      {/* ── EXPECTED vs OBSERVED ── */}
      {activeTab === "metrics" && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500 leading-relaxed">
            Below are the metrics your decision was expected to influence — and what actually happened. Notice where reality matched and where it diverged.
          </p>
          {metrics.map((m, i) => {
            const ms = METRIC_STATE[m.observedState] || METRIC_STATE.EXPECTED;
            const direction = m.expectedDirection === "LOWER" ? "Should decrease" : m.expectedDirection === "HIGHER" ? "Should increase" : "Should stay constant";
            return (
              <div key={i} className="bg-white border border-gray-200 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-extrabold text-gray-900">{m.metric}</p>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider ${ms.color}`}>
                    {ms.label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-1">Before</p>
                    <p className="text-xl font-extrabold font-mono text-gray-800">{m.beforeValue}</p>
                    <p className="text-[10px] text-gray-400 font-mono">{m.unit}</p>
                  </div>
                  <div className="flex flex-col items-center justify-center">
                    <p className={`text-2xl font-bold ${ms.color}`}>{ms.arrow}</p>
                    <p className="text-[10px] text-gray-400 font-mono text-center mt-1">{direction}</p>
                  </div>
                  <div className={`rounded-lg p-3 ${m.observedState === "SUCCESS" ? "bg-emerald-50" : m.observedState === "NEGATIVE" ? "bg-rose-50" : "bg-gray-50"}`}>
                    <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-1">After</p>
                    <p className={`text-xl font-extrabold font-mono ${ms.color}`}>{m.afterValue}</p>
                    <p className="text-[10px] text-gray-400 font-mono">{m.unit}</p>
                  </div>
                </div>
                <p className="text-[10px] font-mono text-gray-400 mt-3 text-center uppercase tracking-widest">{m.outcomeType}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* ── REFLECTION ── */}
      {activeTab === "reflect" && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-xs text-amber-800 leading-relaxed">
              <strong>Reflection matters.</strong> The goal is not to judge whether your decision was right. It is to assess whether you can accurately interpret the consequences, identify your wrong assumptions, and think clearly about what you would do differently.
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-6">
            {([
              { field: "whatWentAsExpected",    label: "1. What went as expected?",                          hint: "Which outcomes matched your prediction?" },
              { field: "whatSurprisedYou",       label: "2. What surprised you?",                            hint: "Which consequence did you not anticipate?" },
              { field: "wrongAssumption",        label: "3. Which assumption was wrong?",                    hint: "What did you believe that turned out to be incorrect?" },
              { field: "underestimatedTradeOff", label: "4. Which trade-off became more important than expected?", hint: "What cost or complexity proved larger than you projected?" },
              { field: "whatWouldChange",        label: "6. What would you change?",                        hint: "If you could revise the decision, what specifically would differ?" },
            ] as const).map(q => (
              <div key={q.field} className="space-y-1.5">
                <label className="text-xs font-bold text-gray-800">{q.label}</label>
                <p className="text-[11px] text-gray-400">{q.hint}</p>
                <textarea
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg p-3 text-sm focus:outline-none focus:border-[#266DF0] focus:ring-1 focus:ring-[#266DF0]/20 transition-colors resize-y"
                  value={form[q.field]}
                  disabled={!!outcome.reflection}
                  onChange={e => setForm(f => ({ ...f, [q.field]: e.target.value }))}
                  placeholder="Keep it concise and specific..."
                />
              </div>
            ))}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-800">5. Would you make the same decision again?</label>
              <div className="flex gap-3">
                {(["YES", "PARTIALLY", "NO"] as const).map(v => (
                  <button
                    key={v}
                    disabled={!!outcome.reflection}
                    onClick={() => setForm(f => ({ ...f, wouldDecideSame: v }))}
                    className={`flex-1 py-2.5 rounded-lg border text-xs font-mono font-bold uppercase tracking-wider transition-colors ${
                      form.wouldDecideSame === v
                        ? v === "YES" ? "bg-emerald-500 text-white border-emerald-500"
                          : v === "NO" ? "bg-rose-500 text-white border-rose-500"
                          : "bg-amber-500 text-white border-amber-500"
                        : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!outcome.reflection && (
            <button onClick={handleReflect} disabled={saving}
              className="w-full bg-[#266DF0] text-white py-3 rounded-xl text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors disabled:opacity-60 shadow-xs">
              {saving ? "Submitting..." : "Submit Reflection & Complete Outcome"}
            </button>
          )}
        </div>
      )}

      {/* ── FOLLOW-UP / REVERSAL ── */}
      {activeTab === "followup" && (
        <div className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="text-xs text-blue-900 leading-relaxed">
              <strong>Adaptive Engineering:</strong> If system consequences show that an architecture decision is no longer appropriate or requires refinement, you can propose a follow-up architectural revision or supersede the original decision.
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-800">1. Why is a follow-up or reversal necessary?</label>
              <p className="text-[11px] text-gray-400">Summarize the empirical metrics or unexpected trade-offs that drive this revision.</p>
              <textarea
                rows={3}
                disabled={!!outcome.followUpNote}
                className="w-full border border-gray-200 rounded-lg p-3 text-sm focus:outline-none focus:border-[#266DF0] focus:ring-1 focus:ring-[#266DF0]/20 transition-colors"
                value={followUpRationale}
                onChange={e => setFollowUpRationale(e.target.value)}
                placeholder="E.g., Operational complexity and eventual consistency lag exceed acceptable thresholds..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-800">2. What is the proposed architectural change?</label>
              <p className="text-[11px] text-gray-400">Specify the new architecture decision, rollback strategy, or mitigation plan.</p>
              <textarea
                rows={3}
                disabled={!!outcome.followUpNote}
                className="w-full border border-gray-200 rounded-lg p-3 text-sm focus:outline-none focus:border-[#266DF0] focus:ring-1 focus:ring-[#266DF0]/20 transition-colors"
                value={followUpProposedChange}
                onChange={e => setFollowUpProposedChange(e.target.value)}
                placeholder="E.g., Introduce a synchronous fallback path with dead-letter queue replay tooling..."
              />
            </div>

            {outcome.followUpNote ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
                <p className="text-xs font-bold text-emerald-800 mb-1">Follow-Up Decision Logged</p>
                <p className="text-xs text-emerald-700">{outcome.followUpNote}</p>
                <button
                  onClick={() => router.push(`/decisions/${outcome.decisionId}`)}
                  className="mt-3 text-xs font-mono font-bold text-[#266DF0] hover:underline block"
                >
                  Go to Architecture Decision Record →
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4 pt-2">
                <button
                  onClick={handleFollowUpSubmit}
                  disabled={saving}
                  className="bg-[#266DF0] text-white px-6 py-2.5 rounded-lg text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Log Follow-Up Action"}
                </button>
                <button
                  onClick={() => router.push(`/decisions/${outcome.decisionId}`)}
                  className="text-xs font-mono text-gray-500 hover:text-gray-900 underline"
                >
                  Draft ADR Supersession →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ReflField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0]">{label}</p>
      <p className="text-sm text-gray-800 leading-relaxed">{value}</p>
    </div>
  );
}
