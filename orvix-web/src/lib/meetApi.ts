import { fetchWithAuth } from "@/lib/api";

export interface MeetTokenResponse {
  sessionId: string;
  roomName: string;
  serverUrl: string;
  token: string;
  expiresAt: string;
  participantRole: "ENGINEER" | "MENTOR";
  participantName: string;
  otherParticipantName: string;
  otherParticipantRole: "ENGINEER" | "MENTOR";
  topic: string;
  scheduledStart: string;
  scheduledEnd: string;
  isOtherParticipantWaiting: boolean;
  isHost: boolean;
}

export async function fetchMeetToken(sessionId: string): Promise<MeetTokenResponse> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/token`, {
    method: "POST",
  });
}

export async function endMeetSession(sessionId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/end`, {
    method: "POST",
  });
}

export async function admitParticipantApi(sessionId: string, participantId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/admit/${participantId}`, { method: "POST" });
}

export async function rejectParticipantApi(sessionId: string, participantId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/reject/${participantId}`, { method: "POST" });
}

export async function muteParticipantApi(sessionId: string, participantId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/mute/${participantId}`, { method: "POST" });
}

export async function disableCameraApi(sessionId: string, participantId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/camera/${participantId}`, { method: "POST" });
}

export async function removeParticipantApi(sessionId: string, participantId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/remove/${participantId}`, { method: "POST" });
}

export async function lockMeetingApi(sessionId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/lock`, { method: "POST" });
}

export async function unlockMeetingApi(sessionId: string): Promise<void> {
  return fetchWithAuth(`/sessions/${sessionId}/meet/unlock`, { method: "POST" });
}

export interface MeetContextResponse {
  sessionId: string;
  topic: string;
  topicLabel: string;
  sessionContext: string;
  company: {
    id: string;
    name: string;
    industry: string;
    architectureSummary: string;
  };
  track: {
    name: string;
    level: string;
    focus: string;
  };
  sprint: {
    name: string;
    objective: string;
  };
  experience: {
    id: string;
    title: string;
    complexity: string;
    context: string;
    whyExplanation: string;
    requirements: string[];
  };
  submission: {
    id: string;
    status: string;
    language: string;
    content: string;
    createdAt: string;
  } | null;
  reviews: Array<{
    id: string;
    reviewerName: string;
    reviewerRole: string;
    decision: string;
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

