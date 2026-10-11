import { fetchWithAuth } from "@/lib/api";
import { CompetencyProfileItem, CompetencyAssessmentLevel } from "@/lib/competencyApi";

export interface EvidenceTimelineItem {
  evidenceId: string;
  competencyKey: string | null;
  competencyName: string | null;
  level: CompetencyAssessmentLevel;
  observation: string;
  source: string;
  linkedResourceId: string | null;
  createdAt: string;
}

export interface MilestoneItem {
  id: string;
  milestone: string;
  label: string;
  category: "DECISION" | "INCIDENT" | "PR" | "EXPERIENCE" | "COMPETENCY" | "OTHER";
  resourceId: string | null;
  achievedAt: string;
}

export interface FeaturedEvidenceItem {
  id: string | null;
  evidenceId: string;
  competencyKey: string | null;
  competencyName: string | null;
  level: CompetencyAssessmentLevel;
  observation: string;
  source: string;
  note: string | null;
  featured: boolean;
  createdAt: string;
}

export interface OutcomeSummaryItem {
  outcomeId: string;
  decisionId: string;
  decisionTitle: string;
  overallState: string | null;
  status: string;
  hasReflection: boolean;
  revealedAt: string | null;
}

export interface EngineerRecord {
  userId: string;
  journey: {
    currentTitle: string;
    currentLevelKey: string;
    progressNarrative: string;
  };
  strengths: CompetencyProfileItem[];
  developmentAreas: CompetencyProfileItem[];
  allCompetencies: CompetencyProfileItem[];
  totalEvidenceCount: number;
  recentEvidence: EvidenceTimelineItem[];
  milestones: MilestoneItem[];
  featuredEvidence: FeaturedEvidenceItem[];
  outcomes: OutcomeSummaryItem[];
}

export async function fetchEngineerRecord(): Promise<EngineerRecord> {
  return fetchWithAuth("/engineer/record");
}

export async function featureEvidence(evidenceId: string, note?: string): Promise<void> {
  await fetchWithAuth(`/engineer/record/evidence/${evidenceId}/feature`, {
    method: "POST",
    body: JSON.stringify({ note: note || null }),
  });
}

export async function unfeatureEvidence(evidenceId: string): Promise<void> {
  await fetchWithAuth(`/engineer/record/evidence/${evidenceId}/feature`, {
    method: "DELETE",
  });
}
