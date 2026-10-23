import { fetchWithAuth } from "@/lib/api";
import { query, type Page } from "@/lib/adminApi";

/** The admin content editor API (/api/v1/admin/content). Every write is audited server-side. */

export type Publication = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface TicketRow {
  id: string;
  title: string;
  companyName: string | null;
  teamName: string | null;
  sprintTitle: string | null;
  category: string | null;
  difficulty: string;
  sequence: number;
  publication: Publication;
  startedBy: number;
  updatedAt: string | null;
}

export interface TicketNote {
  authorRole: string | null;
  content: string;
}

export interface TicketRequirement {
  requirementType: string;
  description: string;
}

export interface TicketFields {
  sprintId: string | null;
  repositoryId: string | null;
  categoryId: string | null;
  title: string;
  description: string;
  businessContext: string;
  engineeringContext: string;
  requirements: string;
  estimatedMinutes: number;
  difficulty: string;
  sequence: number | null;
  acceptanceCriteria: string[];
  notes: TicketNote[];
  completionRequirements: TicketRequirement[];
}

export interface TicketDetail extends TicketFields {
  id: string;
  companyId: string | null;
  teamId: string | null;
  publication: Publication;
  startedBy: number;
}

export interface Option {
  id: string;
  label: string;
}

export interface TicketOptions {
  companies: {
    id: string;
    name: string;
    teams: { id: string; name: string; sprints: Option[] }[];
    repositories: { id: string; name: string; language: string | null; framework: string | null; productName: string | null }[];
  }[];
  categories: Option[];
  difficulties: string[];
  requirementTypes: string[];
}

export const contentApi = {
  ticketOptions: () => fetchWithAuth<TicketOptions>("/admin/content/tickets/options"),
  tickets: (p: { q?: string; companyId?: string; publication?: string; page: number }) =>
    fetchWithAuth<Page<TicketRow>>(`/admin/content/tickets${query({ ...p, size: 25 })}`),
  ticket: (id: string) => fetchWithAuth<TicketDetail>(`/admin/content/tickets/${id}`),
  createTicket: (fields: TicketFields) =>
    fetchWithAuth<TicketDetail>("/admin/content/tickets", { method: "POST", body: JSON.stringify(fields) }),
  updateTicket: (id: string, fields: TicketFields) =>
    fetchWithAuth<TicketDetail>(`/admin/content/tickets/${id}`, { method: "PUT", body: JSON.stringify(fields) }),
  setTicketPublication: (id: string, publication: Publication) =>
    fetchWithAuth<TicketDetail>(`/admin/content/tickets/${id}/publication`, {
      method: "POST",
      body: JSON.stringify({ publication }),
    }),
};

export const PUBLICATION_LABEL: Record<Publication, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

/** "TESTS_PASSING" -> "Tests passing". */
export function humanEnum(value: string | null | undefined): string {
  if (!value) return "";
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface ScenarioRow {
  id: string;
  title: string;
  publication: Publication;
  submissions: number;
  updatedAt: string | null;
}

export interface ScenarioDetail {
  id: string;
  title: string;
  prompt: string;
  publication: Publication;
  submissions: number;
}

export const scenarioApi = {
  list: (p: { q?: string; publication?: string; page: number }) =>
    fetchWithAuth<Page<ScenarioRow>>(`/admin/content/scenarios${query({ ...p, size: 25 })}`),
  get: (id: string) => fetchWithAuth<ScenarioDetail>(`/admin/content/scenarios/${id}`),
  create: (fields: { title: string; prompt: string }) =>
    fetchWithAuth<ScenarioDetail>("/admin/content/scenarios", { method: "POST", body: JSON.stringify(fields) }),
  update: (id: string, fields: { title: string; prompt: string }) =>
    fetchWithAuth<ScenarioDetail>(`/admin/content/scenarios/${id}`, { method: "PUT", body: JSON.stringify(fields) }),
  setPublication: (id: string, publication: Publication) =>
    fetchWithAuth<ScenarioDetail>(`/admin/content/scenarios/${id}/publication`, {
      method: "POST",
      body: JSON.stringify({ publication }),
    }),
};

export interface IncidentRow {
  id: string;
  title: string;
  companyName: string | null;
  incidentType: string | null;
  severity: string | null;
  publication: Publication;
  started: number;
  updatedAt: string | null;
}

export interface IncidentEvidence {
  evidenceType: string;
  title: string;
  content: string;
}

export interface IncidentFields {
  companyId: string | null;
  productId: string | null;
  title: string;
  incidentType: string | null;
  severity: string | null;
  symptoms: string;
  impact: string;
  expectedRootCause: string;
  validMitigation: string;
  learningObjectives: string;
  permanentFixTicketId: string | null;
  evidence: IncidentEvidence[];
}

export interface IncidentDetail extends IncidentFields {
  id: string;
  publication: Publication;
  started: number;
}

export interface IncidentOptions {
  companies: { id: string; name: string; products: Option[]; tickets: Option[] }[];
  incidentTypes: string[];
  severities: string[];
  evidenceTypes: string[];
}

export const incidentApi = {
  options: () => fetchWithAuth<IncidentOptions>("/admin/content/incidents/options"),
  list: (p: { q?: string; companyId?: string; publication?: string; page: number }) =>
    fetchWithAuth<Page<IncidentRow>>(`/admin/content/incidents${query({ ...p, size: 25 })}`),
  get: (id: string) => fetchWithAuth<IncidentDetail>(`/admin/content/incidents/${id}`),
  create: (fields: IncidentFields) =>
    fetchWithAuth<IncidentDetail>("/admin/content/incidents", { method: "POST", body: JSON.stringify(fields) }),
  update: (id: string, fields: IncidentFields) =>
    fetchWithAuth<IncidentDetail>(`/admin/content/incidents/${id}`, { method: "PUT", body: JSON.stringify(fields) }),
  setPublication: (id: string, publication: Publication) =>
    fetchWithAuth<IncidentDetail>(`/admin/content/incidents/${id}/publication`, {
      method: "POST",
      body: JSON.stringify({ publication }),
    }),
};

export interface DecisionRow {
  id: string;
  title: string;
  companyName: string | null;
  category: string;
  difficulty: string;
  publication: Publication;
  proposals: number;
  updatedAt: string | null;
}

export interface DecisionOption {
  id: string | null;
  label: string;
  summary: string;
}

export interface DecisionFields {
  companyId: string | null;
  title: string;
  category: string | null;
  difficulty: string | null;
  industry: string;
  businessContext: string;
  engineeringContext: string;
  problem: string;
  currentArchitecture: string;
  constraints: string;
  availableEvidence: string;
  options: DecisionOption[];
  affectedSystems: string;
  relevantCompetencies: string;
}

export interface DecisionDetail extends DecisionFields {
  id: string;
  publication: Publication;
  proposals: number;
}

export interface DecisionOptions {
  companies: Option[];
  categories: string[];
  difficulties: string[];
}

export const decisionApi = {
  options: () => fetchWithAuth<DecisionOptions>("/admin/content/decisions/options"),
  list: (p: { q?: string; publication?: string; page: number }) =>
    fetchWithAuth<Page<DecisionRow>>(`/admin/content/decisions${query({ ...p, size: 25 })}`),
  get: (id: string) => fetchWithAuth<DecisionDetail>(`/admin/content/decisions/${id}`),
  create: (fields: DecisionFields) =>
    fetchWithAuth<DecisionDetail>("/admin/content/decisions", { method: "POST", body: JSON.stringify(fields) }),
  update: (id: string, fields: DecisionFields) =>
    fetchWithAuth<DecisionDetail>(`/admin/content/decisions/${id}`, { method: "PUT", body: JSON.stringify(fields) }),
  setPublication: (id: string, publication: Publication) =>
    fetchWithAuth<DecisionDetail>(`/admin/content/decisions/${id}/publication`, {
      method: "POST",
      body: JSON.stringify({ publication }),
    }),
};
