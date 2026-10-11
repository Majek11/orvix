import { fetchWithAuth } from "@/lib/api";

export interface DecisionScenario {
  id: string;
  companyId: string | null;
  title: string;
  category: string;
  businessContext: string;
  engineeringContext: string;
  problem: string;
  currentArchitecture: string | null;
  constraints: string;
  availableEvidence: string | null;
  decisionOptions: string | null; // JSON string
  affectedSystems: string | null;
  relevantCompetencies: string | null;
  difficulty: string;
  industry: string | null;
  hasUserDecision: boolean;
}

export interface Alternative {
  id?: string;
  name: string;
  description: string;
  pros: string;
  cons: string;
  reasonRejected: string;
  sortOrder?: number;
}

export interface ReviewEntry {
  id: string;
  reviewerId: string;
  outcome: string;
  comment: string;
  createdAt: string;
}

export interface ArchitectureDecision {
  id: string;
  userId: string;
  scenarioId: string;
  companyId: string | null;
  teamId: string | null;
  title: string;
  context: string;
  problem: string;
  decision: string;
  rationale: string;
  tradeOffs: string | null;
  risks: string | null;
  consequences: string | null;
  status: "PROPOSED" | "UNDER_REVIEW" | "ACCEPTED" | "REJECTED" | "SUPERSEDED";
  supersededBy: string | null;
  adrNumber: number | null;
  submittedAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  alternatives: Alternative[];
  reviews: ReviewEntry[];
}

export interface ProposeDecisionRequest {
  title: string;
  context: string;
  problem: string;
  decision: string;
  rationale: string;
  tradeOffs?: string;
  risks?: string;
  consequences?: string;
  teamId?: string;
  alternatives?: Alternative[];
}

export async function fetchScenarios(companyId?: string): Promise<DecisionScenario[]> {
  const query = companyId ? `?companyId=${companyId}` : "";
  return fetchWithAuth(`/decisions/scenarios${query}`);
}

export async function fetchScenario(scenarioId: string): Promise<DecisionScenario> {
  return fetchWithAuth(`/decisions/scenarios/${scenarioId}`);
}

export async function fetchMyDecisions(): Promise<ArchitectureDecision[]> {
  return fetchWithAuth("/decisions");
}

export async function fetchMyDecisionForScenario(scenarioId: string): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/scenario/${scenarioId}/my`);
}

export async function fetchDecision(decisionId: string): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/${decisionId}`);
}

export async function fetchTeamDecisions(teamId: string): Promise<ArchitectureDecision[]> {
  return fetchWithAuth(`/decisions/team/${teamId}`);
}

export async function proposeDecision(scenarioId: string, req: ProposeDecisionRequest): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/scenario/${scenarioId}/propose`, {
    method: "POST",
    body: JSON.stringify(req),
  });
}

export async function submitForReview(decisionId: string): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/${decisionId}/submit`, { method: "POST" });
}

export async function reviewDecision(decisionId: string, outcome: string, comment: string): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/${decisionId}/review`, {
    method: "POST",
    body: JSON.stringify({ outcome, comment }),
  });
}

export async function acceptDecision(decisionId: string): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/${decisionId}/accept`, { method: "POST" });
}

export async function rejectDecision(decisionId: string, reason: string): Promise<ArchitectureDecision> {
  return fetchWithAuth(`/decisions/${decisionId}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
