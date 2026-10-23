import { fetchWithAuth } from './api';

// Peer review: advice from other engineers. It never approves work; a reviewer still does.

export interface PeerQueueItem {
  linkId: string;
  ticketTitle: string;
  companyName: string | null;
  brandColor: string | null;
  difficulty: string | null;
  authorName: string;
  round: number;
  reviewsSoFar: number;
  requestedAt: string;
}

export interface PeerQueue {
  eligible: boolean;
  notEligibleReason: string | null;
  reviewsGiven: number;
  ratedHelpful: number;
  items: PeerQueueItem[];
}

export interface PeerFileComment {
  path: string;
  line: number | null;
  comment: string;
}

export interface PeerReview {
  id: string;
  reviewerName: string;
  round: number;
  summary: string;
  strengths: string | null;
  suggestions: string | null;
  questions: string | null;
  fileComments: PeerFileComment[];
  helpful: boolean | null;
  createdAt: string;
}

export interface DiffFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string | null;
  truncated: boolean;
}

export interface PeerSubmission {
  linkId: string;
  ticketTitle: string;
  ticketDescription: string | null;
  acceptanceCriteria: string[];
  companyName: string | null;
  brandColor: string | null;
  authorName: string;
  round: number;
  prNumber: number;
  prTitle: string;
  prDescription: string | null;
  prUrl: string;
  diff: { available: boolean; note: string | null; files: DiffFile[] };
  myReview: PeerReview | null;
}

export interface PeerAuthorView {
  requested: boolean;
  canRequest: boolean;
  round: number;
  reviews: PeerReview[];
}

export interface SubmitPeerReview {
  summary: string;
  strengths: string;
  suggestions: string;
  questions: string;
  fileComments: PeerFileComment[];
}

export const getPeerQueue = (): Promise<PeerQueue> => fetchWithAuth('/peer-reviews/queue');

export const getPeerSubmission = (linkId: string): Promise<PeerSubmission> =>
  fetchWithAuth(`/peer-reviews/submissions/${linkId}`);

export const submitPeerReview = (linkId: string, body: SubmitPeerReview): Promise<PeerReview> =>
  fetchWithAuth(`/peer-reviews/submissions/${linkId}`, { method: 'POST', body: JSON.stringify(body) });

export const getPeerReviewsFor = (assignmentId: string): Promise<PeerAuthorView> =>
  fetchWithAuth(`/peer-reviews/assignments/${assignmentId}`);

export const requestPeerReview = (assignmentId: string): Promise<PeerAuthorView> =>
  fetchWithAuth(`/peer-reviews/assignments/${assignmentId}/request`, { method: 'POST' });

export const withdrawPeerReview = (assignmentId: string): Promise<PeerAuthorView> =>
  fetchWithAuth(`/peer-reviews/assignments/${assignmentId}/request`, { method: 'DELETE' });

export const ratePeerReview = (reviewId: string, helpful: boolean): Promise<PeerReview> =>
  fetchWithAuth(`/peer-reviews/${reviewId}/rating`, { method: 'PUT', body: JSON.stringify({ helpful }) });
