"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { fetchMyOutcomes, EngineeringOutcome, ObservedMetric } from "@/lib/outcomeApi";

const STATE_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  POSITIVE: { label: "Positive",  color: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  NEGATIVE: { label: "Negative",  color: "bg-rose-100 text-rose-700",       dot: "bg-rose-500" },
  MIXED:    { label: "Mixed",     color: "bg-amber-100 text-amber-700",      dot: "bg-amber-500" },
  NEUTRAL:  { label: "Neutral",   color: "bg-gray-100 text-gray-600",        dot: "bg-gray-400" },
  UNKNOWN:  { label: "Unknown",   color: "bg-gray-100 text-gray-500",        dot: "bg-gray-300" },
};

const STATUS_CONFIG: Record<string, string> = {
  PENDING:    "bg-gray-100 text-gray-500",
  AVAILABLE:  "bg-[#266DF0]/10 text-[#266DF0]",
  REFLECTING: "bg-amber-100 text-amber-700",
  COMPLETE:   "bg-emerald-100 text-emerald-700",
};

export default function OutcomesPage() {
  const [outcomes, setOutcomes] = useState<EngineeringOutcome[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyOutcomes()
      .then(setOutcomes)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-mono font-extrabold text-gray-400 uppercase tracking-widest animate-pulse">Loading outcomes...</div>
      </div>
    );
  }

  const complete = outcomes.filter(o => o.status === "COMPLETE").length;
  const pending  = outcomes.filter(o => o.status === "AVAILABLE").length;

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Header */}
      <div className="mb-8 border-b border-gray-200 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Engineering Consequences & Learning
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 mb-1">
          Engineering Outcomes
        </h1>
        <p className="text-sm text-gray-500 leading-relaxed max-w-3xl">
          Good engineers make informed decisions. Great engineers understand the consequences. Here you see what actually happened — compare your expectations against reality and reflect on what you would do differently.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Total Outcomes", value: outcomes.length },
          { label: "Awaiting Reflection", value: pending },
          { label: "Reflections Complete", value: complete },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
            <div className="text-2xl font-extrabold font-mono text-[#266DF0]">{s.value}</div>
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* List */}
      {outcomes.length === 0 ? (
        <div className="text-center py-20 bg-white border border-dashed border-gray-200 rounded-xl">
          <p className="font-medium text-gray-700 mb-1">No outcomes yet.</p>
          <p className="text-sm text-gray-400 mb-4">Outcomes appear once an Architecture Decision Record is accepted.</p>
          <Link href="/decisions" className="text-sm text-[#266DF0] font-bold hover:underline">
            Go to Architecture Decisions →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {outcomes.map(outcome => {
            const state = STATE_CONFIG[outcome.overallState || "UNKNOWN"];
            const statusCls = STATUS_CONFIG[outcome.status] || "bg-gray-100 text-gray-500";
            const metrics: ObservedMetric[] = outcome.observedMetrics
              ? JSON.parse(outcome.observedMetrics) : [];
            const successCount = metrics.filter(m => m.observedState === "SUCCESS").length;
            const negativeCount = metrics.filter(m => m.observedState === "NEGATIVE").length;

            return (
              <Link
                key={outcome.id}
                href={`/outcomes/${outcome.id}`}
                className="block bg-white border border-gray-200 rounded-xl p-6 hover:border-[#266DF0]/40 hover:shadow-md transition-all group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider ${statusCls}`}>
                        {outcome.status === "AVAILABLE" ? "Awaiting Reflection" : outcome.status.replace("_", " ")}
                      </span>
                      {outcome.overallState && (
                        <span className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider ${state.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${state.dot}`} />
                          {state.label} Outcome
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-extrabold text-gray-900 group-hover:text-[#266DF0] transition-colors">
                      {outcome.decisionTitle}
                    </h3>
                    <p className="text-xs text-gray-400 font-mono">{outcome.scenarioTitle}</p>

                    {metrics.length > 0 && (
                      <div className="flex items-center gap-3 pt-1">
                        {successCount > 0 && (
                          <span className="text-[10px] font-mono text-emerald-600">
                            {successCount} metric{successCount !== 1 ? "s" : ""} improved
                          </span>
                        )}
                        {negativeCount > 0 && (
                          <span className="text-[10px] font-mono text-rose-600">
                            {negativeCount} metric{negativeCount !== 1 ? "s" : ""} worse than expected
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    {outcome.revealedAt && (
                      <div className="text-[10px] font-mono text-gray-400">
                        {new Date(outcome.revealedAt).toLocaleDateString()}
                      </div>
                    )}
                    <div className="text-xs font-mono font-bold text-[#266DF0] group-hover:translate-x-0.5 transition-transform">
                      {outcome.status === "COMPLETE" ? "View Outcome →" : "Reflect →"}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
