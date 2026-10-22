import { fetchWithAuth } from "@/lib/api";

export interface MeetTokenResponse {
  sessionId: string;
  /** ADMITTED: token is set. WAITING_FOR_HOST: the meeting is locked; ask again shortly. */
  admission: "ADMITTED" | "WAITING_FOR_HOST";
  roomName: string;
  serverUrl: string | null;
  token: string | null;
  expiresAt: string | null;
  participantRole: "ENGINEER" | "MENTOR";
  participantName: string;
  participantIdentity: string;
  otherParticipantName: string;
  otherParticipantRole: "ENGINEER" | "MENTOR";
  otherParticipantIdentity: string;
  topic: string;
  scheduledStart: string;
  scheduledEnd: string;
  isHost: boolean;
  publishSources: string[];
}

export type MeetAdmission = "OPEN" | "WAITING_FOR_HOST" | "REMOVED" | "ENDED" | "NOT_YET_OPEN";

/** Lobby information. Issues no token; safe to poll. */
export interface MeetJoinInfo {
  sessionId: string;
  sessionStatus: string;
  topic: string;
  scheduledStart: string;
  scheduledEnd: string;
  joinOpensAt: string;
  isHost: boolean;
  participantRole: "ENGINEER" | "MENTOR";
  participantName: string;
  participantIdentity: string;
  otherParticipantName: string;
  otherParticipantRole: "ENGINEER" | "MENTOR";
  otherParticipantIdentity: string;
  meetLocked: boolean;
  /** False when no media provider is configured or Meet is switched off. */
  mediaAvailable: boolean;
  mediaProvider: string;
  unavailableReason: string | null;
  admission: MeetAdmission;
  /** Whether the other participant is connected right now; null when unknown. */
  otherParticipantPresent: boolean | null;
}

export interface MeetParticipantState {
  identity: string;
  name: string;
  role: "ENGINEER" | "MENTOR";
  admitted: boolean;
  removed: boolean;
  muted: boolean;
  cameraDisabled: boolean;
  waiting: boolean;
  waitingSince: string | null;
  connected: boolean;
}

export interface MeetStateResponse {
  sessionStatus: string;
  meetLocked: boolean;
  participants: MeetParticipantState[];
}

/** Host actions are always saved; providerApplied says whether the live room was updated too. */
export interface MeetHostActionResponse {
  action: string;
  saved: boolean;
  providerApplied: boolean;
  message: string;
}

export async function fetchMeetJoinInfo(sessionId: string): Promise<MeetJoinInfo> {
  return fetchWithAuth(`/sessions/${sessionId}/meet`);
}

export async function fetchMeetState(sessionId: string): Promise<MeetStateResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/state`);
}

export async function fetchMeetToken(sessionId: string): Promise<MeetTokenResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/token`, {
    method: "POST",
  });
}

function hostAction(sessionId: string, path: string): Promise<MeetHostActionResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/${path}`, { method: "POST" });
}

export const endMeetSession = (sessionId: string) => hostAction(sessionId, "end");
export const admitParticipantApi = (sessionId: string, participantId: string) => hostAction(sessionId, `admit/${participantId}`);
export const rejectParticipantApi = (sessionId: string, participantId: string) => hostAction(sessionId, `reject/${participantId}`);
export const muteParticipantApi = (sessionId: string, participantId: string) => hostAction(sessionId, `mute/${participantId}`);
export const allowMicrophoneApi = (sessionId: string, participantId: string) => hostAction(sessionId, `allow-microphone/${participantId}`);
export const disableCameraApi = (sessionId: string, participantId: string) => hostAction(sessionId, `camera/${participantId}`);
export const allowCameraApi = (sessionId: string, participantId: string) => hostAction(sessionId, `allow-camera/${participantId}`);
export const removeParticipantApi = (sessionId: string, participantId: string) => hostAction(sessionId, `remove/${participantId}`);
export const lockMeetingApi = (sessionId: string) => hostAction(sessionId, "lock");
export const unlockMeetingApi = (sessionId: string) => hostAction(sessionId, "unlock");

export interface MeetContextResponse {
  sessionId: string;
  topic: string;
  topicLabel: string;
  sessionContext: string;
  /** The engineer's enrolled company; null when they are not enrolled. */
  company: {
    id: string;
    name: string;
    industry: string | null;
    architectureSummary: string | null;
  } | null;
  track: {
    name: string;
    level: string;
    focus: string;
  } | null;
  sprint: {
    name: string;
    objective: string;
  } | null;
  /** The experience linked to this booking; null when none was linked. */
  experience: {
    id: string;
    title: string;
    complexity: string | null;
    context: string | null;
    whyExplanation: string | null;
    requirements: string[];
  } | null;
  /** The engineer's submission for the linked experience only. */
  submission: {
    id: string;
    status: string;
    language: string | null;
    content: string;
    createdAt: string;
  } | null;
  reviews: Array<{
    id: string;
    reviewerName: string;
    reviewerRole: string | null;
    decision: string | null;
    overallAssessment: string;
    createdAt: string;
  }>;
}

export async function fetchMeetContext(sessionId: string): Promise<MeetContextResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/context`, { method: "GET" });
}

export async function fetchMeetSubmission(sessionId: string): Promise<MeetContextResponse["submission"]> {
  return fetchWithAuth(`/sessions/${sessionId}/submission`, { method: "GET" });
}

// ─── Collaborative Session Workspace Types & APIs ───────────────────────────
export interface DiscussionPoint {
  id: string;
  content: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicalDecision {
  id: string;
  title: string;
  description: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  assigneeId: string | null;
  assigneeName: string;
  status: "OPEN" | "COMPLETED";
  createdBy: string;
  createdByName: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParticipantInfo {
  userId: string;
  name: string;
  role: "ENGINEER" | "MENTOR";
}

export interface SessionWorkspaceResponse {
  id: string;
  sessionId: string;
  sharedNotes: string | null;
  nextSteps: string | null;
  version: number;
  updatedAt: string;
  discussionPoints: DiscussionPoint[];
  technicalDecisions: TechnicalDecision[];
  actionItems: ActionItem[];
  engineerInfo: ParticipantInfo;
  mentorInfo: ParticipantInfo;
}

export interface PrivateNoteResponse {
  id: string;
  sessionId: string;
  mentorId: string;
  notes: string | null;
  updatedAt: string;
}

export async function fetchSessionWorkspace(sessionId: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace`, { method: "GET" });
}

export async function updateSharedNotes(sessionId: string, sharedNotes: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/notes`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sharedNotes }),
  });
}

export async function updateNextSteps(sessionId: string, nextSteps: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/next-steps`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nextSteps }),
  });
}

export async function addDiscussionPoint(sessionId: string, content: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/discussions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
}

export async function updateDiscussionPoint(sessionId: string, id: string, content: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/discussions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
}

export async function deleteDiscussionPoint(sessionId: string, id: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/discussions/${id}`, { method: "DELETE" });
}

export async function addTechnicalDecision(sessionId: string, title: string, description: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/decisions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, description }),
  });
}

export async function updateTechnicalDecision(sessionId: string, id: string, title: string, description: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/decisions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, description }),
  });
}

export async function deleteTechnicalDecision(sessionId: string, id: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/decisions/${id}`, { method: "DELETE" });
}

export async function addActionItem(sessionId: string, title: string, description: string, assigneeId?: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, description, assigneeId }),
  });
}

export async function updateActionItem(sessionId: string, id: string, updates: { title?: string; description?: string; assigneeId?: string; status?: string }): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/actions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
}

export async function deleteActionItem(sessionId: string, id: string): Promise<SessionWorkspaceResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/actions/${id}`, { method: "DELETE" });
}

export async function fetchPrivateMentorNotes(sessionId: string): Promise<PrivateNoteResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/private-notes`, { method: "GET" });
}

export async function updatePrivateMentorNotes(sessionId: string, notes: string): Promise<PrivateNoteResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/workspace/private-notes`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ notes }),
  });
}

