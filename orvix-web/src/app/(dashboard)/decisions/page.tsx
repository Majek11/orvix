"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchScenarios, fetchMyDecisions, DecisionScenario, ArchitectureDecision } from "@/lib/decisionApi";
import { fetchWithAuth } from "@/lib/api";

const CATEGORY_CONFIG: Record<string, { label: string; color: string; border: string }> = {
  ARCHITECTURE:   { label: "Architecture",    color: "bg-blue-100 text-[#266DF0]",           border: "border-blue-200" },
  TRADE_OFF:      { label: "Trade-Off",        color: "bg-violet-100 text-violet-700",        border: "border-violet-200" },
  LEADERSHIP:     { label: "Leadership",       color: "bg-amber-100 text-amber-700",          border: "border-amber-200" },
  RELIABILITY:    { label: "Reliability",      color: "bg-rose-100 text-rose-700",            border: "border-rose-200" },
  SECURITY:       { label: "Security",         color: "bg-emerald-100 text-emerald-700",      border: "border-emerald-200" },
};

const DIFFICULTY_COLOR: Record<string, string> = {
  JUNIOR:      "text-emerald-600 bg-emerald-50 border-emerald-200",
  INTERMEDIATE:"text-blue-600 bg-blue-50 border-blue-200",
  SENIOR:      "text-violet-600 bg-violet-50 border-violet-200",
  PRINCIPAL:   "text-rose-600 bg-rose-50 border-rose-200",
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  PROPOSED:      { label: "Draft",          color: "bg-gray-100 text-gray-600" },
  UNDER_REVIEW:  { label: "Under Review",   color: "bg-amber-100 text-amber-700" },
  ACCEPTED:      { label: "Accepted",       color: "bg-emerald-100 text-emerald-700" },
  REJECTED:      { label: "Rejected",       color: "bg-rose-100 text-rose-700" },
  SUPERSEDED:    { label: "Superseded",     color: "bg-gray-100 text-gray-500" },
};

export default function DecisionsPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<DecisionScenario[]>([]);
  const [myDecisions, setMyDecisions] = useState<ArchitectureDecision[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"scenarios" | "my_adrs">("scenarios");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [company] = await Promise.all([
          fetchWithAuth("/company").catch(() => null),
        ]);
        const cId = company?.id ?? null;
        setCompanyId(cId);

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

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-mono font-extrabold text-gray-400 uppercase tracking-widest animate-pulse">
          Loading decision center...
        </div>
      </div>
    );
  }

  const categories = [...new Set(scenarios.map(s => s.category))];
  const filteredScenarios = categoryFilter
    ? scenarios.filter(s => s.category === categoryFilter)
    : scenarios;

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Header */}
      <div className="mb-8 border-b border-gray-200 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Engineering Leadership & Technical Judgment
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 mb-1">
          Architecture Decision Center
        </h1>
        <p className="text-sm text-gray-500 leading-relaxed max-w-3xl">
          Real engineering is not just writing code — it's making decisions under constraints, defending trade-offs, and owning consequences. Pick a scenario, propose your Architecture Decision Record, and submit it for peer review.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Available Scenarios", value: scenarios.length },
          { label: "My Decisions", value: myDecisions.length },
          { label: "Under Review", value: myDecisions.filter(d => d.status === "UNDER_REVIEW").length },
          { label: "Accepted ADRs", value: myDecisions.filter(d => d.status === "ACCEPTED").length },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
            <div className="text-2xl font-extrabold font-mono text-[#266DF0]">{s.value}</div>
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex bg-white border border-gray-200 rounded-xl p-1.5 gap-1 mb-6 font-mono w-fit shadow-xs">
        {(["scenarios", "my_adrs"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === tab ? "bg-[#266DF0] text-white shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            {tab === "scenarios" ? "Decision Scenarios" : "My ADRs"}
          </button>
        ))}
      </div>

      {/* Scenario List */}
      {activeTab === "scenarios" && (
        <div>
          {/* Category Filter */}
          <div className="flex gap-2 mb-6 flex-wrap font-mono">
            <button
              onClick={() => setCategoryFilter(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                !categoryFilter ? "bg-[#266DF0] text-white border-[#266DF0]" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
              }`}
            >
              All
            </button>
            {categories.map(c => {
              const cfg = CATEGORY_CONFIG[c] || { label: c, color: "bg-gray-100 text-gray-600", border: "border-gray-200" };
              return (
                <button
                  key={c}
                  onClick={() => setCategoryFilter(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    categoryFilter === c ? "bg-[#266DF0] text-white border-[#266DF0]" : `bg-white text-gray-600 border-gray-200 hover:border-gray-400`
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredScenarios.map(scenario => {
              const cfg = CATEGORY_CONFIG[scenario.category] || { label: scenario.category, color: "bg-gray-100 text-gray-700", border: "border-gray-200" };
              const diffCfg = DIFFICULTY_COLOR[scenario.difficulty] || "text-gray-600 bg-gray-50 border-gray-200";

              return (
                <div
                  key={scenario.id}
                  className="bg-white border border-gray-200 rounded-xl p-6 hover:border-[#266DF0]/50 hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
                  onClick={() => router.push(`/decisions/${scenario.id}`)}
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider border ${cfg.color} ${cfg.border}`}>
                        {cfg.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider border ${diffCfg}`}>
                        {scenario.difficulty}
                      </span>
                      {scenario.hasUserDecision && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider border bg-emerald-100 text-emerald-700 border-emerald-200">
                          ✓ ADR Filed
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-extrabold text-gray-900 leading-snug group-hover:text-[#266DF0] transition-colors">
                      {scenario.title}
                    </h2>

                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-3">
                      {scenario.problem}
                    </p>

                    {scenario.industry && (
                      <div className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">
                        {scenario.industry.replace("_", " ")}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-gray-400">
                      {scenario.currentArchitecture ? "Architecture included" : "Open-ended"}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#266DF0] group-hover:translate-x-0.5 transition-transform">
                      {scenario.hasUserDecision ? "View ADR →" : "Start Decision →"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredScenarios.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <p className="font-medium">No scenarios match this filter.</p>
            </div>
          )}
        </div>
      )}

      {/* My ADRs List */}
      {activeTab === "my_adrs" && (
        <div className="space-y-4">
          {myDecisions.length === 0 ? (
            <div className="text-center py-16 bg-white border border-gray-200 border-dashed rounded-xl">
              <p className="font-medium text-gray-700 mb-1">No Architecture Decision Records yet.</p>
              <p className="text-sm text-gray-400">Pick a scenario above and file your first ADR.</p>
            </div>
          ) : (
            myDecisions.map(d => {
              const st = STATUS_CONFIG[d.status] || { label: d.status, color: "bg-gray-100 text-gray-600" };
              return (
                <Link
                  key={d.id}
                  href={`/decisions/${d.scenarioId}/adr`}
                  className="block bg-white border border-gray-200 rounded-xl p-6 hover:border-[#266DF0]/50 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {d.adrNumber && (
                          <span className="text-[10px] font-mono font-extrabold text-[#266DF0]">
                            ADR-{String(d.adrNumber).padStart(3, "0")}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider ${st.color}`}>
                          {st.label}
                        </span>
                        {d.reviews.length > 0 && (
                          <span className="text-[10px] font-mono text-gray-400">
                            {d.reviews.length} review{d.reviews.length !== 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-gray-900 truncate">{d.title}</h3>
                      <p className="text-xs text-gray-500 line-clamp-2">{d.decision}</p>
                    </div>
                    <div className="text-xs text-gray-400 font-mono shrink-0 text-right">
                      <div>{new Date(d.submittedAt).toLocaleDateString()}</div>
                      <div className="text-[#266DF0] font-bold mt-1">View →</div>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
