import { fetchWithAuth } from './api';

export type CompetencyAssessmentLevel = 'NOT_OBSERVED' | 'INTRODUCED' | 'DEVELOPING' | 'CAPABLE' | 'STRONG';

export interface CompetencyEvidence {
  id: string;
  competencyId: string;
  competencyKey: string;
  competencyName: string;
  assessmentLevel: CompetencyAssessmentLevel;
  observation: string;
  source: string;
  reviewId?: string;
  workAssignmentId?: string;
  createdAt: string;
}

export interface CompetencyProfileItem {
  key: string;
  name: string;
  category: string;
  description: string;
  currentLevel: CompetencyAssessmentLevel;
  evidenceCount: number;
  lastEvaluatedAt?: string;
  recentEvidence: CompetencyEvidence[];
}

export interface EngineerCompetencyProfile {
  userId: string;
  progressionTitle: string;
  progressionLevelKey: string;
  demonstratedStrengths: CompetencyProfileItem[];
  developmentAreas: CompetencyProfileItem[];
  allCompetencies: CompetencyProfileItem[];
  totalEvidenceCount: number;
}

export interface DevelopmentAreaItem {
  competencyKey: string;
  competencyName: string;
  currentLevel: CompetencyAssessmentLevel;
  reason: string;
  recentObservations: string[];
}

export interface DevelopmentAreaResponse {
  developmentAreas: DevelopmentAreaItem[];
  recommendedFocusCategory: string;
}

export interface ProgressionNextLevelRequirements {
  nextLevelKey: string;
  nextLevelTitle: string;
  requiredCapableCompetencies: number;
  currentCapableCompetencies: number;
  requiredTotalEvidence: number;
  currentTotalEvidence: number;
  pendingCompetenciesToDemonstrate: string[];
}

export interface ProgressionStatusResponse {
  currentLevelKey: string;
  currentTitle: string;
  description: string;
  rankOrder: number;
  achievedAt: string;
  nextLevelRequirements?: ProgressionNextLevelRequirements;
}

export interface RecommendedWorkItem {
  assignmentId: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  estimatedMinutes: number;
  targetCompetencyKey: string;
  targetCompetencyName: string;
  rationale: string;
}

export interface WorkRecommendationResponse {
  recommendations: RecommendedWorkItem[];
  primaryTargetCompetencyKey: string;
  rationaleSummary: string;
}

export async function fetchCompetencyProfile(): Promise<EngineerCompetencyProfile> {
  return fetchWithAuth('/engineer/competencies');
}

export async function fetchProgressionStatus(): Promise<ProgressionStatusResponse> {
  return fetchWithAuth('/engineer/progression');
}

export async function fetchDevelopmentAreas(): Promise<DevelopmentAreaResponse> {
  return fetchWithAuth('/engineer/development-areas');
}

export async function fetchRecommendedWork(): Promise<WorkRecommendationResponse> {
  return fetchWithAuth('/engineer/recommended-work');
}
