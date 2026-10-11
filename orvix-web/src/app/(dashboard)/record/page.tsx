"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  fetchEngineerRecord, featureEvidence, unfeatureEvidence,
  EngineerRecord, FeaturedEvidenceItem, EvidenceTimelineItem, MilestoneItem,
} from "@/lib/recordApi";
import { CompetencyProfileItem } from "@/lib/competencyApi";
import {
  fetchNextExperience, startRecommendation, skipRecommendation,
  NextExperienceResponse, TYPE_ICONS, COMPLEXITY_LABELS, COMPLEXITY_COLORS,
} from "@/lib/journeyApi";

// ── Design tokens ─────────────────────────────────────────────────────────────

const LEVEL_CONFIG: Record<string, { label: string; color: string; bar: string; width: string }> = {
  NOT_OBSERVED:  { label: "Not observed",   color: "text-gray-400",    bar: "bg-gray-200",      width: "w-0" },
  INTRODUCED:    { label: "Introduced",     color: "text-gray-500",    bar: "bg-gray-300",      width: "w-1/5" },
  DEVELOPING:    { label: "Developing",     color: "text-amber-600",   bar: "bg-amber-400",     width: "w-2/5" },
  CAPABLE:       { label: "Capable",        color: "text-blue-600",    bar: "bg-[#266DF0]",     width: "w-3/5" },
  PROFICIENT:    { label: "Proficient",     color: "text-violet-600",  bar: "bg-violet-500",    width: "w-4/5" },
  EXPERT:        { label: "Expert",         color: "text-emerald-600", bar: "bg-emerald-500",   width: "w-full" },
};

const SOURCE_LABEL: Record<string, { label: string; color: string }> = {
  ADR_PROPOSED:         { label: "ADR Proposed",       color: "text-blue-600" },
  ADR_APPROVED:         { label: "ADR Approved",        color: "text-emerald-600" },
  ADR_ACCEPTED:         { label: "ADR Accepted",        color: "text-emerald-700" },
  OUTCOME_REFLECTION:   { label: "Outcome Reflection",  color: "text-violet-600" },
  OUTCOME_ANALYSIS:     { label: "Outcome Analysis",    color: "text-violet-600" },
  REVIEW:               { label: "Code Review",         color: "text-[#266DF0]" },
  INCIDENT_RESOLVED:    { label: "Incident Resolved",   color: "text-rose-600" },
  POSTMORTEM_COMPLETED: { label: "Postmortem",          color: "text-amber-600" },
};

const MILESTONE_CAT: Record<string, string> = {
  DECISION:   "bg-blue-100 text-blue-700",
  INCIDENT:   "bg-rose-100 text-rose-700",
  PR:         "bg-emerald-100 text-emerald-700",
  EXPERIENCE: "bg-amber-100 text-amber-700",
  COMPETENCY: "bg-violet-100 text-violet-700",
  OTHER:      "bg-gray-100 text-gray-600",
};

const OUTCOME_STATE: Record<string, string> = {
  POSITIVE: "text-emerald-600",
  NEGATIVE: "text-rose-600",
  MIXED:    "text-amber-600",
  NEUTRAL:  "text-gray-500",
};

type Tab = "overview" | "competencies" | "evidence" | "milestones" | "outcomes";

// ── Page ──────────────────────────────────────────────────────────────────────

export default function EngineerRecordPage() {
  const [record, setRecord] = useState<EngineerRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [selectedComp, setSelectedComp] = useState<CompetencyProfileItem | null>(null);
  const [nextExp, setNextExp] = useState<NextExperienceResponse | null>(null);
  const [nextExpLoading, setNextExpLoading] = useState(true);

  useEffect(() => {
    fetchEngineerRecord().then(setRecord).catch(console.error).finally(() => setLoading(false));
    fetchNextExperience().then(setNextExp).catch(console.error).finally(() => setNextExpLoading(false));
  }, []);

  const handleFeature = async (item: FeaturedEvidenceItem) => {
    if (item.featured) {
      await unfeatureEvidence(item.evidenceId);
    } else {
      await featureEvidence(item.evidenceId);
    }
    const updated = await fetchEngineerRecord();
    setRecord(updated);
  };

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-xs font-mono font-extrabold text-gray-400 uppercase tracking-widest animate-pulse">
        Loading engineering record...
      </div>
    </div>
  );
  if (!record) return null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview",     label: "Overview" },
    { id: "competencies", label: "Competencies" },
    { id: "evidence",     label: `Evidence (${record.totalEvidenceCount})` },
    { id: "milestones",   label: "Milestones" },
    { id: "outcomes",     label: "Outcomes" },
  ];

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* ── Header ── */}
      <div className="mb-6 border-b border-gray-200 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Evidence-Based Engineering Record
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 mb-1">
          {record.journey.currentTitle}
        </h1>
        <p className="text-sm text-gray-500 leading-relaxed max-w-3xl mt-2">
          {record.journey.progressNarrative}
        </p>
      </div>

      {/* ── Next Engineering Challenge card ── */}
      {!nextExpLoading && nextExp && (
        <div className="mb-6 rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-start gap-4 p-5">
            <div className="flex-shrink-0 text-2xl mt-0.5">
              {TYPE_ICONS[nextExp.type] ?? "📌"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400">
                  Next Engineering Challenge
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                  COMPLEXITY_COLORS[nextExp.complexity] ?? "bg-gray-50 text-gray-500 border-gray-200"
                }`}>
                  {COMPLEXITY_LABELS[nextExp.complexity] ?? nextExp.complexity}
                </span>
              </div>
              <p className="text-sm font-bold text-gray-900 mb-1">{nextExp.title}</p>
              <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{nextExp.whyExplanation}</p>
            </div>
            <div className="flex flex-col items-end gap-2 flex-shrink-0">
              <Link
                href="/journey"
                onClick={() => startRecommendation(nextExp.recommendationId).catch(() => {})}
                className="px-4 py-2 rounded-lg bg-[#266DF0] text-white text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Begin →
              </Link>
              <button
                onClick={() => skipRecommendation(nextExp.recommendationId).then(() => setNextExp(null)).catch(() => {})}
                className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Tabs ── */}
      <div className="flex bg-white border border-gray-200 rounded-xl p-1.5 gap-1 mb-6 font-mono flex-wrap shadow-xs">
        {tabs.map(t => (
          <button key={t.id} onClick={() => { setActiveTab(t.id); setSelectedComp(null); }}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === t.id ? "bg-[#266DF0] text-white shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ── */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Strengths */}
            {record.strengths.length > 0 && (
              <RecordSection title="Demonstrated Strengths" accent>
                <div className="space-y-3">
                  {record.strengths.map(c => (
                    <CompetencyRow key={c.key} item={c} onClick={() => { setSelectedComp(c); setActiveTab("competencies"); }} />
                  ))}
                </div>
              </RecordSection>
            )}

            {/* Development areas */}
            {record.developmentAreas.length > 0 && (
              <RecordSection title="Areas to Develop">
                <p className="text-xs text-gray-400 mb-3 leading-relaxed">
                  These competencies have early evidence. Additional work would strengthen this record.
                </p>
                <div className="space-y-3">
                  {record.developmentAreas.map(c => (
                    <CompetencyRow key={c.key} item={c} onClick={() => { setSelectedComp(c); setActiveTab("competencies"); }} />
                  ))}
                </div>
              </RecordSection>
            )}

            {/* Recent evidence */}
            <RecordSection title="Recent Evidence">
              <div className="space-y-2">
                {record.recentEvidence.slice(0, 8).map((e, i) => (
                  <EvidenceRow key={i} item={e} />
                ))}
              </div>
              {record.totalEvidenceCount > 8 && (
                <button onClick={() => setActiveTab("evidence")}
                  className="mt-3 text-xs font-mono font-bold text-[#266DF0] hover:underline">
                  View all {record.totalEvidenceCount} evidence items →
                </button>
              )}
            </RecordSection>
          </div>

          {/* Right column */}
          <div className="space-y-4">
            {/* Stats */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-3">
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400">Engineering Record</p>
              {[
                { label: "Total Evidence",    value: record.totalEvidenceCount },
                { label: "Competencies",       value: record.allCompetencies.filter(c => c.evidenceCount > 0).length },
                { label: "Milestones",         value: record.milestones.length },
                { label: "Outcomes",           value: record.outcomes.length },
                { label: "Reflections",        value: record.outcomes.filter(o => o.hasReflection).length },
              ].map(s => (
                <div key={s.label} className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">{s.label}</span>
                  <span className="text-sm font-extrabold font-mono text-[#266DF0]">{s.value}</span>
                </div>
              ))}
            </div>

            {/* Featured evidence */}
            {record.featuredEvidence.filter(f => f.featured).length > 0 && (
              <div className="bg-[#266DF0]/5 border border-[#266DF0]/20 rounded-xl p-5">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-3">
                  Featured Evidence
                </p>
                <div className="space-y-3">
                  {record.featuredEvidence.filter(f => f.featured).slice(0, 4).map(f => (
                    <div key={f.evidenceId} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${
                          LEVEL_CONFIG[f.level]?.color || "text-gray-500"
                        }`}>
                          {f.competencyName}
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 leading-relaxed line-clamp-2">{f.observation}</p>
                      {f.note && <p className="text-[11px] text-gray-400 italic">{f.note}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent milestones */}
            {record.milestones.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
                <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">Recent Milestones</p>
                <div className="space-y-2">
                  {record.milestones.slice(0, 5).map(m => (
                    <div key={m.id} className="flex items-start gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold uppercase tracking-wider shrink-0 ${MILESTONE_CAT[m.category]}`}>
                        {m.category}
                      </span>
                      <p className="text-xs text-gray-700 leading-tight">{m.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── COMPETENCIES ── */}
      {activeTab === "competencies" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <RecordSection title="All Competencies">
              <div className="space-y-1">
                {record.allCompetencies.map(c => (
                  <button key={c.key} onClick={() => setSelectedComp(c)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-center justify-between ${
                      selectedComp?.key === c.key ? "bg-[#266DF0]/10 border border-[#266DF0]/30" : "hover:bg-gray-50 border border-transparent"
                    }`}>
                    <div>
                      <p className="text-xs font-bold text-gray-800">{c.name}</p>
                      <p className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${LEVEL_CONFIG[c.currentLevel]?.color || "text-gray-400"}`}>
                        {LEVEL_CONFIG[c.currentLevel]?.label}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-gray-400">{c.evidenceCount}</span>
                  </button>
                ))}
              </div>
            </RecordSection>
          </div>

          <div className="lg:col-span-2">
            {selectedComp ? (
              <CompetencyDetail item={selectedComp} />
            ) : (
              <div className="bg-white border border-dashed border-gray-200 rounded-xl p-12 text-center">
                <p className="text-gray-400 text-sm">Select a competency to view evidence detail</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── EVIDENCE ── */}
      {activeTab === "evidence" && (
        <div className="space-y-3">
          <p className="text-xs text-gray-500 leading-relaxed mb-4">
            Every evidence item is traceable to an engineering action. Feature items that best represent your capability.
          </p>
          {record.featuredEvidence.map((item, i) => (
            <EvidenceCard key={item.evidenceId} item={item} onToggleFeature={() => handleFeature(item)} />
          ))}
        </div>
      )}

      {/* ── MILESTONES ── */}
      {activeTab === "milestones" && (
        <div>
          {record.milestones.length === 0 ? (
            <EmptyState title="No milestones yet." detail="Complete engineering work to achieve milestones." />
          ) : (
            <div className="relative space-y-0">
              {record.milestones.map((m, i) => (
                <div key={m.id} className="flex gap-4 pb-6">
                  <div className="flex flex-col items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#266DF0] shrink-0 mt-1" />
                    {i < record.milestones.length - 1 && (
                      <div className="w-px flex-1 bg-gray-200 mt-1" />
                    )}
                  </div>
                  <div className="pb-2 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-extrabold uppercase tracking-wider ${MILESTONE_CAT[m.category]}`}>
                        {m.category}
                      </span>
                      <span className="text-[10px] font-mono text-gray-400">
                        {new Date(m.achievedAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-gray-800">{m.label}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── OUTCOMES ── */}
      {activeTab === "outcomes" && (
        <div className="space-y-3">
          {record.outcomes.length === 0 ? (
            <EmptyState
              title="No outcomes yet."
              detail="Outcomes are generated when an Architecture Decision Record is accepted."
              action={{ label: "Go to Architecture Decisions →", href: "/decisions" }}
            />
          ) : (
            record.outcomes.map(o => (
              <Link key={o.outcomeId} href={`/outcomes/${o.outcomeId}`}
                className="block bg-white border border-gray-200 rounded-xl p-5 hover:border-[#266DF0]/40 hover:shadow-sm transition-all group">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {o.overallState && (
                        <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${OUTCOME_STATE[o.overallState] || "text-gray-500"}`}>
                          {o.overallState} outcome
                        </span>
                      )}
                      <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
                        o.hasReflection ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                      }`}>
                        {o.hasReflection ? "Reflection complete" : "Awaiting reflection"}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-gray-900 group-hover:text-[#266DF0] transition-colors">{o.decisionTitle}</p>
                    {o.revealedAt && (
                      <p className="text-[10px] font-mono text-gray-400">{new Date(o.revealedAt).toLocaleDateString()}</p>
                    )}
                  </div>
                  <span className="text-xs font-mono font-bold text-[#266DF0] shrink-0 group-hover:translate-x-0.5 transition-transform">View →</span>
                </div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function RecordSection({ title, children, accent }: { title: string; children: React.ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-5 border shadow-xs ${accent ? "bg-[#266DF0]/5 border-[#266DF0]/20" : "bg-white border-gray-200"}`}>
      <p className={`text-[10px] font-mono font-extrabold uppercase tracking-widest mb-3 ${accent ? "text-[#266DF0]" : "text-gray-400"}`}>
        {title}
      </p>
      {children}
    </div>
  );
}

function CompetencyRow({ item, onClick }: { item: CompetencyProfileItem; onClick: () => void }) {
  const cfg = LEVEL_CONFIG[item.currentLevel] || LEVEL_CONFIG.NOT_OBSERVED;
  return (
    <button onClick={onClick} className="w-full text-left group">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-bold text-gray-800 group-hover:text-[#266DF0] transition-colors">{item.name}</p>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${cfg.color}`}>{cfg.label}</span>
          <span className="text-[10px] font-mono text-gray-400">{item.evidenceCount}</span>
        </div>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${cfg.bar} ${cfg.width}`} />
      </div>
    </button>
  );
}

function EvidenceRow({ item }: { item: EvidenceTimelineItem }) {
  const src = SOURCE_LABEL[item.source] || { label: item.source, color: "text-gray-500" };
  const level = LEVEL_CONFIG[item.level] || LEVEL_CONFIG.NOT_OBSERVED;
  return (
    <div className="flex gap-3 py-2 border-b border-gray-100 last:border-0">
      <div className="shrink-0 pt-0.5">
        <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${level.bar}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          {item.competencyName && (
            <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${level.color}`}>
              {item.competencyName}
            </span>
          )}
          <span className={`text-[10px] font-mono ${src.color}`}>{src.label}</span>
          <span className="text-[10px] font-mono text-gray-300">
            {new Date(item.createdAt).toLocaleDateString()}
          </span>
        </div>
        <p className="text-xs text-gray-700 leading-relaxed line-clamp-2">{item.observation}</p>
      </div>
    </div>
  );
}

function EvidenceCard({ item, onToggleFeature }: { item: FeaturedEvidenceItem; onToggleFeature: () => void }) {
  const src = SOURCE_LABEL[item.source] || { label: item.source, color: "text-gray-500" };
  const level = LEVEL_CONFIG[item.level] || LEVEL_CONFIG.NOT_OBSERVED;
  return (
    <div className={`bg-white border rounded-xl p-5 transition-all ${item.featured ? "border-[#266DF0]/40 shadow-xs" : "border-gray-200"}`}>
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            {item.competencyName && (
              <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${level.color}`}>
                {item.competencyName}
              </span>
            )}
            <span className={`text-[10px] font-mono ${src.color}`}>{src.label}</span>
            <span className="text-[10px] font-mono text-gray-300">
              {new Date(item.createdAt).toLocaleDateString()}
            </span>
            {item.featured && (
              <span className="text-[10px] font-mono font-extrabold text-[#266DF0] uppercase tracking-wider">Featured</span>
            )}
          </div>
          <p className="text-sm text-gray-800 leading-relaxed">{item.observation}</p>
          {item.note && <p className="text-xs text-gray-400 italic">{item.note}</p>}
        </div>
        <button onClick={onToggleFeature}
          className={`shrink-0 px-3 py-1.5 rounded-lg border text-[10px] font-mono font-bold uppercase tracking-wider transition-colors ${
            item.featured
              ? "border-gray-200 text-gray-400 hover:text-rose-500 hover:border-rose-200"
              : "border-[#266DF0]/30 text-[#266DF0] hover:bg-[#266DF0]/10"
          }`}>
          {item.featured ? "Remove" : "Feature"}
        </button>
      </div>
    </div>
  );
}

function CompetencyDetail({ item }: { item: CompetencyProfileItem }) {
  const cfg = LEVEL_CONFIG[item.currentLevel] || LEVEL_CONFIG.NOT_OBSERVED;
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-5">
      <div>
        <p className={`text-[10px] font-mono font-extrabold uppercase tracking-widest ${cfg.color} mb-1`}>
          {item.category}
        </p>
        <h2 className="text-xl font-extrabold text-gray-900">{item.name}</h2>
        <p className="text-sm text-gray-500 mt-1">{item.description}</p>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${cfg.bar} ${cfg.width}`} />
        </div>
        <span className={`text-sm font-bold font-mono ${cfg.color}`}>{cfg.label}</span>
        <span className="text-sm font-bold font-mono text-gray-400">{item.evidenceCount} evidence</span>
      </div>

      <div>
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400 mb-3">
          Evidence ({item.recentEvidence?.length ?? 0})
        </p>
        {(!item.recentEvidence || item.recentEvidence.length === 0) ? (
          <p className="text-sm text-gray-400 italic">No evidence recorded yet for this competency.</p>
        ) : (
          <div className="space-y-3">
            {item.recentEvidence.map((e, i) => {
              const src = SOURCE_LABEL[e.source] || { label: e.source, color: "text-gray-500" };
              const lvl = LEVEL_CONFIG[e.assessmentLevel] || LEVEL_CONFIG.NOT_OBSERVED;
              return (
                <div key={i} className="border border-gray-100 rounded-lg p-4 bg-gray-50 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-mono font-extrabold uppercase tracking-wider ${lvl.color}`}>
                      {lvl.label}
                    </span>
                    <span className={`text-[10px] font-mono ${src.color}`}>{src.label}</span>
                    <span className="text-[10px] font-mono text-gray-300">
                      {new Date(e.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-gray-800 leading-relaxed">{e.observation}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyState({ title, detail, action }: {
  title: string; detail: string; action?: { label: string; href: string };
}) {
  return (
    <div className="text-center py-20 bg-white border border-dashed border-gray-200 rounded-xl">
      <p className="font-medium text-gray-700 mb-1">{title}</p>
      <p className="text-sm text-gray-400 mb-4">{detail}</p>
      {action && <Link href={action.href} className="text-sm text-[#266DF0] font-bold hover:underline">{action.label}</Link>}
    </div>
  );
}
