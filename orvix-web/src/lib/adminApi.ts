import { fetchWithAuth } from "@/lib/api";

export type Role = "ENGINEER" | "REVIEWER" | "FACILITATOR" | "ADMIN";
export const ROLES: Role[] = ["ENGINEER", "REVIEWER", "FACILITATOR", "ADMIN"];

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface AdminUserRow {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: Role;
  emailVerified: boolean;
  suspended: boolean;
  createdAt: string;
}

export interface AuditRow {
  id: string;
  createdAt: string;
  actorId: string | null;
  actorEmail: string | null;
  event: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  ipAddress: string | null;
}

export interface AdminUserDetail {
  user: AdminUserRow;
  suspendedAt: string | null;
  suspendedReason: string | null;
  lastSignInAt: string | null;
  githubUsername: string | null;
  mentorRepliesThisMonth: number;
  mentorCostMicrosAllTime: number;
  sessionsBookedAsEngineer: number;
  incidentsStarted: number;
  /** PAYSTACK (paying) or COMP (granted), while the user has Pro. */
  proSource: "PAYSTACK" | "COMP" | null;
  proUntil: string | null;
  recentActivity: AuditRow[];
  adminActions: AuditRow[];
}

export interface AdminSessionRow {
  id: string;
  status: "PENDING" | "SCHEDULED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
  scheduledStart: string;
  scheduledEnd: string;
  topic: string | null;
  engineerId: string;
  engineerName: string | null;
  engineerEmail: string | null;
  mentorProfileId: string;
  mentorName: string | null;
  meetingStarted: boolean;
  priceMinor: number | null;
  paymentStatus: "NONE" | "AWAITING" | "PAID" | "REFUNDED" | "REFUND_FAILED" | "EXPIRED";
}

export interface AdminOverview {
  usersTotal: number;
  usersVerified: number;
  usersSuspended: number;
  newUsersLast7Days: number;
  newUsersLast30Days: number;
  activeUsersLast7Days: number;
  usersByRole: Record<Role, number>;
  mentorRepliesThisMonth: number;
  mentorCostMicrosThisMonth: number;
  mentorActiveEngineersThisMonth: number;
  topMentorUsersThisMonth: { userId: string; email: string | null; replies: number; costMicros: number }[];
  sessionsUpcoming: number;
  sessionsCompletedLast30Days: number;
  sessionsCancelledLast30Days: number;
  mentorProfilesPending: number;
}

export function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== "" && v !== false) q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const adminApi = {
  overview: () => fetchWithAuth<AdminOverview>("/admin/overview"),
  users: (p: { q?: string; role?: string; status?: string; page: number }) =>
    fetchWithAuth<Page<AdminUserRow>>(`/admin/users${query({ ...p, size: 25 })}`),
  user: (id: string) => fetchWithAuth<AdminUserDetail>(`/admin/users/${id}`),
  changeRole: (id: string, role: Role) =>
    fetchWithAuth(`/admin/users/${id}/role`, { method: "PUT", body: JSON.stringify({ role }) }),
  suspend: (id: string, reason: string) =>
    fetchWithAuth(`/admin/users/${id}/suspend`, { method: "POST", body: JSON.stringify({ reason }) }),
  reinstate: (id: string) => fetchWithAuth(`/admin/users/${id}/reinstate`, { method: "POST" }),
  signOut: (id: string) => fetchWithAuth(`/admin/users/${id}/sign-out`, { method: "POST" }),
  resendVerification: (id: string) => fetchWithAuth(`/admin/users/${id}/resend-verification`, { method: "POST" }),
  grantPro: (id: string, until: string, note: string) =>
    fetchWithAuth(`/admin/users/${id}/grant-pro`, { method: "POST", body: JSON.stringify({ until, note }) }),
  revokePro: (id: string) => fetchWithAuth(`/admin/users/${id}/revoke-pro`, { method: "POST" }),
  sessions: (p: { status?: string; page: number }) =>
    fetchWithAuth<Page<AdminSessionRow>>(`/admin/sessions${query({ ...p, size: 25 })}`),
  cancelSession: (id: string, reason: string) =>
    fetchWithAuth(`/admin/sessions/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }),
  audit: (p: { event?: string; actorId?: string; targetId?: string; adminOnly?: boolean; page: number }) =>
    fetchWithAuth<Page<AuditRow>>(`/admin/audit${query({ ...p, size: 50 })}`),
};

/** Micro-dollars to "$0.014" / "$12.40". */
export function formatUsd(micros: number): string {
  const usd = micros / 1_000_000;
  if (usd === 0) return "$0";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 1,284 / 12.9K / 4.2M */
export function formatCount(n: number): string {
  if (n < 10_000) return n.toLocaleString("en-US");
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function humanRole(role: string): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

export function userName(u: { firstName: string | null; lastName: string | null; email: string }): string {
  const name = [u.firstName, u.lastName].filter(Boolean).join(" ");
  return name || u.email.split("@")[0];
}
