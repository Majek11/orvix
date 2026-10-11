"use client";

import { useState, useEffect, useCallback } from "react";
import {
  fetchAdaptiveJourney,
  skipRecommendation,
  startRecommendation,
  submitRecommendationFeedback,
  AdaptiveJourneyResponse,
  RecommendationHistoryItem,
  COMPLEXITY_LABELS,
  COMPLEXITY_COLORS,
  SCENARIO_TYPE_LABELS,
  TYPE_ICONS,
} from "@/lib/journeyApi";

// ── Design tokens ─────────────────────────────────────────────────────────────

const EVIDENCE_TIER_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  NO_EVIDENCE: { label: "No evidence",      color: "text-gray-400",    dot: "bg-gray-300" },
  LIMITED:     { label: "Limited evidence", color: "text-amber-600",   dot: "bg-amber-400" },
  DEVELOPING:  { label: "Developing",       color: "text-blue-600",    dot: "bg-blue-400" },
  REPEATED:    { label: "Capable",          color: "text-violet-600",  dot: "bg-violet-500" },
  STRONG:      { label: "Strong",           color: "text-emerald-600", dot: "bg-emerald-500" },
};

const STATUS_PILL: Record<string, string> = {
  PENDING:   "bg-amber-50 text-amber-700 border-amber-200",
  STARTED:   "bg-blue-50 text-blue-700 border-blue-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SKIPPED:   "bg-gray-100 text-gray-500 border-gray-200",
};

const FEEDBACK_OPTIONS = [
  { signal: "USEFUL"        as const, label: "Useful",         emoji: "✓" },
  { signal: "TOO_EASY"      as const, label: "Too easy",       emoji: "→" },
  { signal: "TOO_DIFFICULT" as const, label: "Too difficult",  emoji: "↑" },
  { signal: "NOT_RELEVANT"  as const, label: "Not relevant",   emoji: "✕" },
];

type Tab = "next" | "progress" | "history";

// ── Helpers ───────────────────────────────────────────────────────────────────

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d === 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdaptiveJourneyPage() {
  const [journey, setJourney] = useState<AdaptiveJourneyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("next");
  const [feedbackSent, setFeedbackSent] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAdaptiveJourney()
      .then(setJourney)
      .catch((err) => {
        console.error("Failed to load adaptive journey:", err);
        setError(err.message || "Unable to load your engineering journey at this time.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleStart = async (recommendationId: string) => {
    setActionLoading(true);
    try {
      await startRecommendation(recommendationId);
      load();
    } finally {
      setActionLoading(false);
    }
  };

  const handleSkip = async (recommendationId: string) => {
    setActionLoading(true);
    try {
      await skipRecommendation(recommendationId);
      load();
    } finally {
      setActionLoading(false);
    }
  };

  const handleFeedback = async (
    recommendationId: string,
    signal: "USEFUL" | "TOO_EASY" | "TOO_DIFFICULT" | "NOT_RELEVANT"
  ) => {
    await submitRecommendationFeedback(recommendationId, signal);
    setFeedbackSent(recommendationId);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-mono font-extrabold text-gray-400 uppercase tracking-widest animate-pulse">
          Analysing your engineering journey...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 max-w-xl mx-auto w-full">
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-6 text-center w-full">
          <div className="text-red-500 text-3xl mb-2">⚠️</div>
          <h2 className="text-base font-semibold text-red-900 dark:text-red-200 mb-1">
            Journey Unavailable
          </h2>
          <p className="text-xs text-red-700 dark:text-red-300 mb-4 leading-relaxed">
            {error}
          </p>
          <button
            onClick={load}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            Retry Loading Journey
          </button>
        </div>
      </div>
    );
  }

  if (!journey) return null;

  const { currentFocus, nextExperience, alternatives, recentProgress, history } = journey;

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8 max-w-4xl mx-auto w-full">
      {/* ── Header ── */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
          Your Engineering Journey
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Evidence-based recommendations, personalised to your demonstrated capabilities.
        </p>
      </div>

      {/* ── Current Focus banner ── */}
      {currentFocus && (
        <div className="mb-6 rounded-xl border border-violet-200 bg-violet-50 dark:bg-violet-950/30 dark:border-violet-800 p-5">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-violet-100 dark:bg-violet-900 flex items-center justify-center">
              <span className="text-violet-600 text-lg">◎</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold uppercase tracking-widest text-violet-500">
                  Current Focus
                </span>
                {currentFocus.evidenceLevel && (
                  <span className={`text-xs font-medium ${EVIDENCE_TIER_CONFIG[currentFocus.evidenceLevel]?.color ?? "text-gray-500"}`}>
                    · {EVIDENCE_TIER_CONFIG[currentFocus.evidenceLevel]?.label}
                  </span>
                )}
              </div>
              <p className="font-semibold text-gray-900 dark:text-white">
                {currentFocus.competencyName}
                <span className="ml-2 text-xs font-normal text-gray-400">{currentFocus.competencyCategory}</span>
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{currentFocus.narrativeSummary}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Tabs ── */}
      <div className="flex gap-1 mb-6 border-b border-gray-200 dark:border-gray-700">
        {(["next", "progress", "history"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t
                ? "border-b-2 border-gray-900 dark:border-white text-gray-900 dark:text-white"
                : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-200"
            }`}
          >
            {t === "next" ? "Next Experience" : t === "progress" ? "Recent Progress" : "History"}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════
          TAB: Next Experience
      ════════════════════════════════════════════ */}
      {tab === "next" && (
        <div className="space-y-6">
          {nextExperience ? (
            <>
              {/* Primary recommendation card */}
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden shadow-sm">
                {/* Card header */}
                <div className="px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="text-xl">{TYPE_ICONS[nextExperience.type] ?? "📌"}</span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${COMPLEXITY_COLORS[nextExperience.complexity]}`}>
                      {COMPLEXITY_LABELS[nextExperience.complexity]}
                    </span>
                    <span className="text-xs text-gray-400 font-medium">
                      {SCENARIO_TYPE_LABELS[nextExperience.type] ?? nextExperience.type}
                    </span>
                    {nextExperience.industry && (
                      <span className="text-xs text-gray-400">· {nextExperience.industry}</span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    {nextExperience.title}
                  </h2>
                  {nextExperience.targetCompetencies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {nextExperience.targetCompetencies.map((k) => (
                        <span key={k} className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded font-mono">
                          {k}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Scenario context */}
                <div className="px-6 py-4">
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {nextExperience.context}
                  </p>
                </div>

                {/* Why this? */}
                <div className="mx-6 mb-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-amber-600 mb-1.5">
                    Why this experience?
                  </p>
                  <p className="text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                    {nextExperience.whyExplanation}
                  </p>
                </div>

                {/* Actions */}
                <div className="px-6 pb-6 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => handleStart(nextExperience.recommendationId)}
                    disabled={actionLoading}
                    className="px-5 py-2.5 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    Begin Experience
                  </button>
                  <button
                    onClick={() => handleSkip(nextExperience.recommendationId)}
                    disabled={actionLoading}
                    className="px-5 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 text-sm font-medium hover:border-gray-400 transition-colors disabled:opacity-50"
                  >
                    Explore other experiences →
                  </button>
                </div>

                {/* Feedback */}
                {feedbackSent !== nextExperience.recommendationId ? (
                  <div className="px-6 pb-5 border-t border-gray-100 dark:border-gray-800 pt-4">
                    <p className="text-xs text-gray-400 mb-2">Is this recommendation useful?</p>
                    <div className="flex flex-wrap gap-2">
                      {FEEDBACK_OPTIONS.map(({ signal, label, emoji }) => (
                        <button
                          key={signal}
                          onClick={() => handleFeedback(nextExperience.recommendationId, signal)}
                          className="text-xs px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 hover:border-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                        >
                          {emoji} {label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="px-6 pb-5 border-t border-gray-100 dark:border-gray-800 pt-4">
                    <p className="text-xs text-emerald-600">✓ Feedback recorded. Thank you.</p>
                  </div>
                )}
              </div>

              {/* Alternative experiences */}
              {alternatives.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-widest mb-3">
                    Alternative Experiences
                  </h3>
                  <div className="grid gap-3">
                    {alternatives.map((alt) => (
                      <div key={alt.scenarioId} className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 flex items-start gap-3">
                        <span className="text-lg mt-0.5">{TYPE_ICONS[alt.type] ?? "📌"}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="font-medium text-gray-900 dark:text-white text-sm">{alt.title}</span>
                            <span className={`text-xs px-2 py-0.5 rounded border ${COMPLEXITY_COLORS[alt.complexity]}`}>
                              {COMPLEXITY_LABELS[alt.complexity]}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {alt.targetCompetencies.slice(0, 3).map((k) => (
                              <span key={k} className="text-xs text-gray-400 font-mono">{k}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
              <p className="text-4xl mb-4">🎯</p>
              <p className="font-semibold text-gray-700 dark:text-gray-200">No recommendation available yet.</p>
              <p className="text-sm text-gray-400 mt-2">Complete your first engineering experience to generate evidence.</p>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════
          TAB: Recent Progress
      ════════════════════════════════════════════ */}
      {tab === "progress" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-gray-500">
              <span className="font-semibold text-gray-900 dark:text-white">
                {recentProgress.totalEvidenceCount}
              </span>{" "}
              total evidence items generated.
            </p>
          </div>

          {recentProgress.items.length === 0 ? (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
              <p className="text-4xl mb-3">📊</p>
              <p className="text-sm text-gray-400">No evidence yet. Start your first experience.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800">
              {recentProgress.items.map((item) => {
                const tier = EVIDENCE_TIER_CONFIG[
                  item.currentLevel === "NOT_OBSERVED" ? "NO_EVIDENCE" :
                  item.currentLevel === "INTRODUCED"   ? "LIMITED"     :
                  item.currentLevel === "DEVELOPING"   ? "DEVELOPING"  :
                  item.currentLevel === "CAPABLE"      ? "REPEATED"    : "STRONG"
                ] ?? EVIDENCE_TIER_CONFIG.NO_EVIDENCE;
                return (
                  <div key={item.competencyKey} className="flex items-center gap-4 px-5 py-3.5">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${tier.dot}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {item.competencyName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className={`text-xs font-medium ${tier.color}`}>{tier.label}</span>
                      <span className="text-xs text-gray-400">{item.evidenceCount} evidence</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════
          TAB: History
      ════════════════════════════════════════════ */}
      {tab === "history" && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
              <p className="text-4xl mb-3">📖</p>
              <p className="text-sm text-gray-400">No recommendation history yet.</p>
            </div>
          ) : (
            history.map((item: RecommendationHistoryItem) => (
              <div key={item.id} className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
                <div className="flex items-start gap-3">
                  <span className="text-lg mt-0.5">{TYPE_ICONS[item.scenarioType ?? ""] ?? "📌"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="font-medium text-gray-900 dark:text-white text-sm">{item.scenarioTitle}</p>
                      <span className={`text-xs px-2 py-0.5 rounded border ${STATUS_PILL[item.status]}`}>
                        {item.status.toLowerCase()}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 line-clamp-2">{item.reason}</p>
                    <p className="text-xs text-gray-400 mt-1">{relativeDate(item.recommendedAt)}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
