import { fetchWithAuth } from "@/lib/api";

export interface ObservedMetric {
  metric: string;
  unit: string;
  beforeValue: string;
  afterValue: string;
  expectedDirection: string;  // LOWER | HIGHER | SAME
  outcomeType: string;        // PERFORMANCE | RELIABILITY | COST | etc.
  observedState: string;      // SUCCESS | NEGATIVE | EXPECTED
}

export interface SecondaryEffect {
  title: string;
  description: string;
  state: string; // POSITIVE | NEGATIVE | MIXED
}

export interface ReflectionDTO {
  id: string;
  whatWentAsExpected: string;
  whatSurprisedYou: string;
  wrongAssumption: string;
  underestimatedTradeOff: string;
  wouldDecideSame: string;
  whatWouldChange: string;
  createdAt: string;
}

export interface EngineeringOutcome {
  id: string;
  userId: string;
  decisionId: string;
  companyId: string | null;
  teamId: string | null;
  status: "PENDING" | "AVAILABLE" | "REFLECTING" | "COMPLETE";
  overallState: string | null; // POSITIVE | NEGATIVE | MIXED | NEUTRAL | UNKNOWN
  scenarioTitle: string;
  implementationDescription: string;
  observedMetrics: string | null;      // JSON string
  secondaryEffects: string | null;     // JSON string
  revealedAt: string | null;
  completedAt: string | null;
  decisionTitle: string;
  reflection: ReflectionDTO | null;
  followUpNote?: string | null;
  followUpDecisionId?: string | null;
  /** Scenario of the decision this outcome came from; the /decisions/[scenarioId] route needs it. */
  decisionScenarioId?: string | null;
}

export interface SubmitReflectionRequest {
  whatWentAsExpected: string;
  whatSurprisedYou: string;
  wrongAssumption: string;
  underestimatedTradeOff: string;
  wouldDecideSame: "YES" | "NO" | "PARTIALLY";
  whatWouldChange: string;
}

export interface SubmitFollowUpRequest {
  rationale: string;
  proposedChange: string;
  supersedeDecisionId?: string;
}

export async function fetchMyOutcomes(): Promise<EngineeringOutcome[]> {
  return fetchWithAuth("/outcomes");
}

export async function fetchTeamOutcomes(teamId: string): Promise<EngineeringOutcome[]> {
  return fetchWithAuth(`/outcomes/team/${teamId}`);
}

export async function fetchCompanyOutcomes(companyId: string): Promise<EngineeringOutcome[]> {
  return fetchWithAuth(`/outcomes/company/${companyId}`);
}

export async function fetchOutcome(id: string): Promise<EngineeringOutcome> {
  return fetchWithAuth(`/outcomes/${id}`);
}

export async function submitReflection(
  id: string,
  req: SubmitReflectionRequest
): Promise<EngineeringOutcome> {
  return fetchWithAuth(`/outcomes/${id}/reflection`, {
    method: "POST",
    body: JSON.stringify(req),
  });
}

export async function submitFollowUp(
  id: string,
  req: SubmitFollowUpRequest
): Promise<EngineeringOutcome> {
  return fetchWithAuth(`/outcomes/${id}/follow-up`, {
    method: "POST",
    body: JSON.stringify(req),
  });
}
