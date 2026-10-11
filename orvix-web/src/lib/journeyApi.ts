import { fetchWithAuth } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CurrentFocusSection {
  competencyKey: string | null;
  competencyName: string;
  competencyCategory: string;
  evidenceLevel: "NO_EVIDENCE" | "LIMITED" | "DEVELOPING" | "REPEATED" | "STRONG";
  narrativeSummary: string;
}

export interface NextExperienceSection {
  recommendationId: string;
  scenarioSlug: string;
  title: string;
  type: string;
  complexity: "FOUNDATION" | "DEVELOPING" | "ADVANCED" | "LEADERSHIP";
  context: string;
  whyExplanation: string;
  targetCompetencies: string[];
  industry: string | null;
}

export interface AlternativeExperience {
  scenarioId: string;
  slug: string;
  title: string;
  type: string;
  complexity: string;
  targetCompetencies: string[];
}

export interface CompetencyProgressItem {
  competencyKey: string;
  competencyName: string;
  currentLevel: string;
  evidenceCount: number;
}

export interface RecentProgressSection {
  items: CompetencyProgressItem[];
  totalEvidenceCount: number;
}

export interface RecommendationHistoryItem {
  id: string;
  scenarioTitle: string;
  scenarioType: string | null;
  competencyFocus: string | null;
  status: "PENDING" | "STARTED" | "COMPLETED" | "SKIPPED";
  reason: string;
  recommendedAt: string;
  actedAt: string | null;
}

export interface AdaptiveJourneyResponse {
  userId: string;
  currentFocus: CurrentFocusSection | null;
  nextExperience: NextExperienceSection | null;
  alternatives: AlternativeExperience[];
  recentProgress: RecentProgressSection;
  history: RecommendationHistoryItem[];
}

export interface NextExperienceResponse {
  recommendationId: string;
  scenarioSlug: string;
  title: string;
  type: string;
  complexity: string;
  context: string;
  whyExplanation: string;
  targetCompetencies: string[];
  competencyFocus: string | null;
  industry: string | null;
  isExisting: boolean;
}

// ─── API calls ────────────────────────────────────────────────────────────────

/** Full adaptive journey dashboard. */
export async function fetchAdaptiveJourney(): Promise<AdaptiveJourneyResponse> {
  return fetchWithAuth("/engineer/journey");
}

/** Slim next-experience payload for the record page card. */
export async function fetchNextExperience(): Promise<NextExperienceResponse | null> {
  try {
    return await fetchWithAuth("/engineer/journey/next");
  } catch {
    return null;
  }
}

/** Start a recommended experience. */
export async function startRecommendation(id: string): Promise<void> {
  await fetchWithAuth(`/engineer/journey/recommendation/${id}/start`, { method: "POST" });
}

/** Skip a recommendation (no negative signal). */
export async function skipRecommendation(id: string): Promise<void> {
  await fetchWithAuth(`/engineer/journey/recommendation/${id}/skip`, { method: "POST" });
}

/** Submit lightweight feedback on a recommendation. */
export async function submitRecommendationFeedback(
  id: string,
  signal: "USEFUL" | "TOO_EASY" | "TOO_DIFFICULT" | "NOT_RELEVANT"
): Promise<void> {
  await fetchWithAuth(`/engineer/journey/recommendation/${id}/feedback`, {
    method: "POST",
    body: JSON.stringify({ signal }),
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const COMPLEXITY_LABELS: Record<string, string> = {
  FOUNDATION: "Foundation",
  DEVELOPING: "Developing",
  ADVANCED: "Advanced",
  LEADERSHIP: "Leadership",
};

export const SCENARIO_TYPE_LABELS: Record<string, string> = {
  CODING: "Coding",
  DEBUGGING: "Debugging",
  INCIDENT: "Production Incident",
  ARCHITECTURE: "Architecture",
  POSTMORTEM: "Postmortem",
  LEADERSHIP: "Engineering Leadership",
  SYSTEM_DESIGN: "System Design",
};

export const COMPLEXITY_COLORS: Record<string, string> = {
  FOUNDATION: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DEVELOPING: "bg-blue-50 text-blue-700 border-blue-200",
  ADVANCED: "bg-violet-50 text-violet-700 border-violet-200",
  LEADERSHIP: "bg-amber-50 text-amber-700 border-amber-200",
};

export const TYPE_ICONS: Record<string, string> = {
  CODING: "⌨️",
  DEBUGGING: "🔍",
  INCIDENT: "🚨",
  ARCHITECTURE: "🏗️",
  POSTMORTEM: "📋",
  LEADERSHIP: "🎯",
  SYSTEM_DESIGN: "🗺️",
};
