"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  fetchScenario, fetchMyDecisionForScenario,
  proposeDecision, submitForReview,
  DecisionScenario, ArchitectureDecision, Alternative,
} from "@/lib/decisionApi";

const STATUS_COLOR: Record<string, string> = {
  PROPOSED:     "bg-gray-100 text-gray-700",
  UNDER_REVIEW: "bg-amber-100 text-amber-700",
  ACCEPTED:     "bg-emerald-100 text-emerald-700",
  REJECTED:     "bg-rose-100 text-rose-700",
  SUPERSEDED:   "bg-gray-100 text-gray-400",
};

const OUTCOME_CONFIG: Record<string, { label: string; color: string }> = {
  QUESTION:              { label: "Question",               color: "text-blue-600" },
  CONCERN:               { label: "Concern",                color: "text-amber-600" },
  APPROVED:              { label: "Approved",               color: "text-emerald-600" },
  CLARIFICATION_REQUESTED: { label: "Clarification Needed", color: "text-violet-600" },
  REJECTED:              { label: "Rejected",               color: "text-rose-600" },
};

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
      } catch (e: any) { setError(e.message); }
      finally { setLoading(false); }
    }
    load();
  }, [scenarioId]);

  const handleSave = async () => {
    if (!form.decision.trim() || !form.rationale.trim()) {
      setError("Decision and Rationale are required.");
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
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const handleSubmitReview = async () => {
    if (!existingDecision) return;
    setSaving(true);
    try {
      const updated = await submitForReview(existingDecision.id);
      setExistingDecision(updated);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };

  const addAlternative = () =>
    setAlternatives(a => [...a, { name: "", description: "", pros: "", cons: "", reasonRejected: "" }]);

  const updateAlt = (i: number, field: keyof Alternative, val: string) =>
    setAlternatives(a => a.map((alt, idx) => idx === i ? { ...alt, [field]: val } : alt));

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-xs font-mono font-extrabold text-gray-400 uppercase tracking-widest animate-pulse">Loading scenario...</div>
    </div>
  );
  if (!scenario) return null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "context", label: "Scenario Context" },
    { id: "workspace", label: "Decision Workspace" },
    { id: "adr", label: "ADR View" },
  ];

  const parsedOptions: { id: string; label: string; summary: string }[] =
    scenario.decisionOptions ? JSON.parse(scenario.decisionOptions) : [];

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Header */}
      <div className="mb-6 border-b border-gray-200 pb-6">
        <button onClick={() => router.push("/decisions")}
          className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 hover:text-[#266DF0] mb-2 block">
          ← Decision Center
        </button>
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          {scenario.category.replace("_", " ")} · {scenario.difficulty}
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 mb-1">{scenario.title}</h1>
        {existingDecision && (
          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider mt-1 ${STATUS_COLOR[existingDecision.status]}`}>
            {existingDecision.status.replace("_", " ")}
          </span>
        )}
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

      {error && (
        <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg">{error}</div>
      )}

      {/* ── TAB: Context ── */}
      {activeTab === "context" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Section title="Business Context">{scenario.businessContext}</Section>
            <Section title="Engineering Context">{scenario.engineeringContext}</Section>
            <Section title="The Problem" highlight>{scenario.problem}</Section>
            {scenario.currentArchitecture && (
              <div className="bg-slate-900 rounded-xl p-5">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-slate-400 mb-3">Current Architecture</p>
                <pre className="text-sm font-mono text-emerald-400 whitespace-pre-wrap leading-relaxed">{scenario.currentArchitecture}</pre>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-amber-700 mb-3">Hard Constraints</p>
              <p className="text-sm text-amber-900 leading-relaxed whitespace-pre-wrap">{scenario.constraints}</p>
            </div>
            {scenario.availableEvidence && (
              <div className="bg-white border border-gray-200 rounded-xl p-5">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">Available Evidence</p>
                <p className="text-sm text-gray-700 leading-relaxed font-mono whitespace-pre-wrap">{scenario.availableEvidence}</p>
              </div>
            )}
            {parsedOptions.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400">Suggested Options</p>
                {parsedOptions.map(opt => (
                  <div key={opt.id} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-xs font-bold text-gray-800">{opt.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{opt.summary}</p>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => setActiveTab("workspace")}
              className="w-full bg-[#266DF0] text-white py-3 rounded-xl text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors shadow-xs">
              Start Decision Workspace →
            </button>
          </div>
        </div>
      )}

      {/* ── TAB: Workspace ── */}
      {activeTab === "workspace" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-5">
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0]">Your Architecture Decision Record</p>

              <Field label="ADR Title" hint="Concise name for this decision">
                <input className={inputCls} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Introduce Redis idempotency layer" />
              </Field>
              <Field label="Your Decision" hint="State clearly what you have decided to do">
                <textarea rows={3} className={inputCls} value={form.decision} onChange={e => setForm(f => ({ ...f, decision: e.target.value }))} placeholder="We will introduce Redis-based idempotency caching at the API gateway layer..." />
              </Field>
              <Field label="Rationale" hint="Why did you make this decision? Cite constraints and evidence.">
                <textarea rows={4} className={inputCls} value={form.rationale} onChange={e => setForm(f => ({ ...f, rationale: e.target.value }))} placeholder="Current DB lock wait is 280ms. By moving idempotency checks to Redis..." />
              </Field>
              <Field label="Trade-Offs" hint="What are you gaining and giving up?">
                <textarea rows={3} className={inputCls} value={form.tradeOffs} onChange={e => setForm(f => ({ ...f, tradeOffs: e.target.value }))} placeholder="+ Higher throughput at payment acceptance tier&#10;- Redis becomes a dependency; needs HA config&#10;- Operational complexity increases..." />
              </Field>
              <Field label="Risks" hint="What could go wrong? How do you mitigate it?">
                <textarea rows={3} className={inputCls} value={form.risks} onChange={e => setForm(f => ({ ...f, risks: e.target.value }))} placeholder="Redis failure would prevent idempotency checks. Mitigation: fallback to DB check on cache miss..." />
              </Field>
              <Field label="Consequences" hint="What must change as a result of this decision?">
                <textarea rows={2} className={inputCls} value={form.consequences} onChange={e => setForm(f => ({ ...f, consequences: e.target.value }))} placeholder="Settlement worker must read from Redis before processing. Monitoring for Redis hit rate required..." />
              </Field>
            </div>

            {/* Alternatives */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-500">Alternatives Considered</p>
                <button onClick={addAlternative} className="text-xs font-mono font-bold text-[#266DF0] hover:underline">+ Add Alternative</button>
              </div>
              {alternatives.map((alt, i) => (
                <div key={i} className="border border-gray-100 rounded-lg p-4 space-y-3 bg-gray-50">
                  <input className={inputCls} placeholder="Option name" value={alt.name} onChange={e => updateAlt(i, "name", e.target.value)} />
                  <textarea rows={2} className={inputCls} placeholder="Brief description" value={alt.description} onChange={e => updateAlt(i, "description", e.target.value)} />
                  <div className="grid grid-cols-2 gap-3">
                    <textarea rows={2} className={inputCls} placeholder="Pros" value={alt.pros || ""} onChange={e => updateAlt(i, "pros", e.target.value)} />
                    <textarea rows={2} className={inputCls} placeholder="Cons" value={alt.cons || ""} onChange={e => updateAlt(i, "cons", e.target.value)} />
                  </div>
                  <textarea rows={2} className={inputCls} placeholder="Why rejected?" value={alt.reasonRejected || ""} onChange={e => updateAlt(i, "reasonRejected", e.target.value)} />
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={handleSave} disabled={saving}
                className="flex-1 bg-[#266DF0] text-white py-3 rounded-xl text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors disabled:opacity-60 shadow-xs">
                {saving ? "Saving..." : existingDecision ? "Update ADR" : "Save Draft ADR"}
              </button>
              {existingDecision && existingDecision.status === "PROPOSED" && (
                <button onClick={handleSubmitReview} disabled={saving}
                  className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-mono font-bold uppercase tracking-wider hover:bg-black transition-colors disabled:opacity-60 shadow-xs">
                  Submit for Review
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-amber-700 mb-2">Hard Constraints</p>
              <p className="text-xs text-amber-900 leading-relaxed whitespace-pre-wrap">{scenario.constraints}</p>
            </div>
            {scenario.availableEvidence && (
              <div className="bg-white border border-gray-200 rounded-xl p-4">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-2">Evidence</p>
                <p className="text-xs text-gray-700 font-mono leading-relaxed whitespace-pre-wrap">{scenario.availableEvidence}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: ADR View ── */}
      {activeTab === "adr" && existingDecision && (
        <AdrView decision={existingDecision} onSubmitReview={handleSubmitReview} saving={saving} />
      )}
      {activeTab === "adr" && !existingDecision && (
        <div className="text-center py-16 bg-white border border-dashed border-gray-200 rounded-xl">
          <p className="text-gray-700 font-medium mb-1">No ADR filed yet.</p>
          <button onClick={() => setActiveTab("workspace")} className="text-sm text-[#266DF0] font-bold hover:underline">
            Open Decision Workspace →
          </button>
        </div>
      )}
    </div>
  );
}

function Section({ title, children, highlight }: { title: string; children: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-5 ${highlight ? "bg-[#266DF0]/5 border border-[#266DF0]/20" : "bg-white border border-gray-200"}`}>
      <p className={`text-[10px] font-mono font-extrabold uppercase tracking-widest mb-2 ${highlight ? "text-[#266DF0]" : "text-gray-400"}`}>{title}</p>
      <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{children as string}</p>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-500">{label}</label>
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
      {children}
    </div>
  );
}

const inputCls = "w-full border border-gray-200 rounded-lg p-3 text-sm font-sans focus:outline-none focus:border-[#266DF0] focus:ring-1 focus:ring-[#266DF0]/20 transition-colors resize-y bg-white";

function AdrView({ decision, onSubmitReview, saving }: {
  decision: ArchitectureDecision;
  onSubmitReview: () => void;
  saving: boolean;
}) {
  const st = { PROPOSED: "Draft", UNDER_REVIEW: "Under Review", ACCEPTED: "Accepted", REJECTED: "Rejected", SUPERSEDED: "Superseded" };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-5">
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between">
            <div>
              {decision.adrNumber && (
                <p className="text-[10px] font-mono font-extrabold text-[#266DF0] mb-1">
                  ADR-{String(decision.adrNumber).padStart(3, "0")}
                </p>
              )}
              <h2 className="text-xl font-extrabold text-gray-900">{decision.title}</h2>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider ${STATUS_COLOR[decision.status]}`}>
              {st[decision.status]}
            </span>
          </div>

          {[
            { label: "Context", val: decision.context },
            { label: "Problem Statement", val: decision.problem },
            { label: "Decision", val: decision.decision, highlight: true },
            { label: "Rationale", val: decision.rationale },
            { label: "Trade-Offs", val: decision.tradeOffs },
            { label: "Risks", val: decision.risks },
            { label: "Consequences", val: decision.consequences },
          ].filter(x => x.val).map(x => (
            <div key={x.label} className={`rounded-lg p-4 ${x.highlight ? "bg-[#266DF0]/5 border border-[#266DF0]/20" : "bg-gray-50 border border-gray-100"}`}>
              <p className={`text-[10px] font-mono font-extrabold uppercase tracking-widest mb-1.5 ${x.highlight ? "text-[#266DF0]" : "text-gray-400"}`}>{x.label}</p>
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{x.val}</p>
            </div>
          ))}

          {decision.alternatives.length > 0 && (
            <div>
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">Alternatives Considered</p>
              <div className="space-y-3">
                {decision.alternatives.map(alt => (
                  <div key={alt.id} className="border border-gray-200 rounded-lg p-4 bg-white">
                    <p className="text-sm font-bold text-gray-800 mb-1">{alt.name}</p>
                    <p className="text-xs text-gray-600 mb-2">{alt.description}</p>
                    {alt.pros && <p className="text-xs text-emerald-700"><span className="font-bold">+ </span>{alt.pros}</p>}
                    {alt.cons && <p className="text-xs text-rose-700"><span className="font-bold">− </span>{alt.cons}</p>}
                    {alt.reasonRejected && <p className="text-xs text-gray-400 mt-1 italic">Rejected: {alt.reasonRejected}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {decision.status === "PROPOSED" && (
          <button onClick={onSubmitReview} disabled={saving}
            className="w-full bg-[#266DF0] text-white py-3 rounded-xl text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors disabled:opacity-60 shadow-xs">
            {saving ? "Submitting..." : "Submit ADR for Peer Review →"}
          </button>
        )}
      </div>

      <div className="space-y-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">Review Thread</p>
          {decision.reviews.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No reviews yet.</p>
          ) : (
            <div className="space-y-3">
              {decision.reviews.map(r => {
                const cfg = OUTCOME_CONFIG[r.outcome] || { label: r.outcome, color: "text-gray-600" };
                return (
                  <div key={r.id} className="border border-gray-100 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[10px] font-mono font-extrabold uppercase ${cfg.color}`}>{cfg.label}</span>
                      <span className="text-[10px] text-gray-400 font-mono">{new Date(r.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-gray-700 leading-relaxed">{r.comment}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 text-xs text-gray-500 space-y-1 font-mono">
          <div className="flex justify-between"><span className="text-gray-400">Submitted</span><span>{new Date(decision.submittedAt).toLocaleDateString()}</span></div>
          <div className="flex justify-between"><span className="text-gray-400">Updated</span><span>{new Date(decision.updatedAt).toLocaleDateString()}</span></div>
          {decision.resolvedAt && <div className="flex justify-between"><span className="text-gray-400">Resolved</span><span>{new Date(decision.resolvedAt).toLocaleDateString()}</span></div>}
        </div>
      </div>
    </div>
  );
}
