import { fetchWithAuth } from './api';

// ── Types ────────────────────────────────────────────────────────────────────

export type ReviewDecision = 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENT';
// NOT_EVALUATED is form-only (never sent); NOT_APPLICABLE may come back from the API.
export type DimensionStatus = 'SATISFIED' | 'NEEDS_IMPROVEMENT' | 'CRITICAL_CONCERN' | 'NOT_APPLICABLE' | 'NOT_EVALUATED';
export type ReviewDimension =
  | 'CORRECTNESS'
  | 'ARCHITECTURE'
  | 'API_DESIGN'
  | 'ERROR_HANDLING'
  | 'SECURITY'
  | 'TESTING'
  | 'PERFORMANCE'
  | 'MAINTAINABILITY'
  | 'ENGINEERING_DECISIONS'
  | 'EDGE_CASES';

export interface ReviewQueueItem {
  linkId: string;
  assignmentId: string;
  workAssignmentTitle: string;
  category: string;
  difficulty: string;
  engineerUserId: string;
  engineerName: string;
  engineerEmail: string | null;
  companyName: string;
  teamName: string;
  productName: string;
  sprintName: string;
  repoFullName: string;
  prNumber: number;
  prTitle: string;
  prHtmlUrl: string;
  workState: string;
  iterationNumber: number;
  submittedAt: string;
}

export interface ReviewDimensionDTO {
  dimension: ReviewDimension;
  status: DimensionStatus;
  notes: string;
}

export interface ReviewFileCommentDTO {
  id: string;
  filePath: string;
  lineRange: string;
  concern: string;
  question: string;
  suggestion: string;
}

export interface EngineeringReviewDTO {
  id: string;
  workRepositoryLinkId: string;
  githubPullRequestId: string | null;
  reviewerId: string;
  reviewerType: 'HUMAN' | 'SYSTEM';
  reviewerName: string;
  iterationNumber: number;
  decision: ReviewDecision;
  overallAssessment: string;
  strengths: string[];
  concerns: string[];
  questions: string[];
  suggestions: string[];
  requiredChanges: string[];
  optionalImprovements: string[];
  dimensions: ReviewDimensionDTO[];
  fileComments: ReviewFileCommentDTO[];
  createdAt: string;
}

export interface CreateReviewRequest {
  overallAssessment: string;
  strengths: string[];
  concerns: string[];
  questions: string[];
  suggestions: string[];
  requiredChanges: string[];
  optionalImprovements: string[];
  decision: ReviewDecision;
  dimensions: { dimension: ReviewDimension; status: DimensionStatus; notes: string }[];
  fileComments: { filePath: string; lineRange: string; concern: string; question: string; suggestion: string }[];
}

// ── API Calls ────────────────────────────────────────────────────────────────

export const getReviewQueue = (): Promise<ReviewQueueItem[]> =>
  fetchWithAuth('/reviews/queue');

export const claimReview = (linkId: string): Promise<void> =>
  fetchWithAuth(`/reviews/queue/${linkId}/claim`, { method: 'POST' });

export const submitReview = (linkId: string, request: CreateReviewRequest): Promise<EngineeringReviewDTO> =>
  fetchWithAuth(`/reviews/submissions/${linkId}/reviews`, {
    method: 'POST',
    body: JSON.stringify(request),
  });

export const getReviewHistory = (assignmentId: string): Promise<EngineeringReviewDTO[]> =>
  fetchWithAuth(`/reviews/assignments/${assignmentId}`);

export const resubmitWork = (assignmentId: string): Promise<void> =>
  fetchWithAuth(`/reviews/assignments/${assignmentId}/resubmit`, { method: 'POST' });

// ── Constants ────────────────────────────────────────────────────────────────

export const ALL_DIMENSIONS: { key: ReviewDimension; label: string; description: string }[] = [
  { key: 'CORRECTNESS', label: 'Correctness', description: 'Does the implementation satisfy requirements?' },
  { key: 'ARCHITECTURE', label: 'Architecture', description: 'Is the solution appropriately structured?' },
  { key: 'API_DESIGN', label: 'API Design', description: 'Are contracts intuitive and maintainable?' },
  { key: 'ERROR_HANDLING', label: 'Error Handling', description: 'Are failures and edge cases handled correctly?' },
  { key: 'SECURITY', label: 'Security', description: 'Are auth, validation, and abuse cases considered?' },
  { key: 'TESTING', label: 'Testing', description: 'Are meaningful tests present?' },
  { key: 'PERFORMANCE', label: 'Performance', description: 'Are obvious performance problems present?' },
  { key: 'MAINTAINABILITY', label: 'Maintainability', description: 'Is the code understandable and maintainable?' },
  { key: 'ENGINEERING_DECISIONS', label: 'Engineering Decisions', description: 'Are technical decisions explained and justified?' },
  { key: 'EDGE_CASES', label: 'Edge Cases', description: 'Has the engineer considered realistic failure scenarios?' },
];

export const DIMENSION_STATUS_OPTIONS: { value: DimensionStatus; label: string; color: string }[] = [
  { value: 'NOT_EVALUATED', label: 'Not Evaluated', color: 'text-slate-400' },
  { value: 'SATISFIED', label: 'Satisfied', color: 'text-emerald-400' },
  { value: 'NEEDS_IMPROVEMENT', label: 'Needs Improvement', color: 'text-amber-400' },
  { value: 'CRITICAL_CONCERN', label: 'Critical Issue', color: 'text-red-400' },
];
