import { fetchWithAuth } from "@/lib/api";

export interface HumanMentor {
  id: string;
  userId: string;
  mentorName: string;
  headline: string | null;
  bio: string | null;
  company: string | null;
  role: string | null;
  yearsExperience: number;
  isPublished: boolean;
  schedulingConnected: boolean;
  calendlyUrl: string | null;
  expertise: string[];
  canBook: boolean;
  createdAt: string;
  /** Curated mentors: only APPROVED profiles are discoverable and bookable. Set by administrators. */
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  /** The administrator's note (owner's own view only). */
  reviewNote: string | null;
  /** Price per session in kobo, or null when sessions are free. */
  sessionPriceMinor: number | null;
}

export interface UpdateMentorProfilePayload {
  headline?: string;
  bio?: string;
  company?: string;
  role?: string;
  yearsExperience?: number;
  isPublished?: boolean;
  topics?: string[];
  /** Whole naira per session; 0 = free. */
  sessionPriceNaira?: number;
}

export interface ConnectSchedulingPayload {
  calendlyUrl: string;
  calendlyUserUri?: string;
}

export interface ActiveExperienceContext {
  id: string;
  title: string;
  context: string;
}

export interface BookingContext {
  mentorId: string;
  mentorUserId: string;
  mentorName: string;
  headline: string | null;
  company: string | null;
  calendlyUrl: string | null;
  canBook: boolean;
  /** Price per session in kobo, or null when free. */
  sessionPriceMinor: number | null;
  topics: string[];
  activeExperience: ActiveExperienceContext | null;
}

export interface CreateBookingPayload {
  topic: string;
  context?: string;
  experienceId?: string;
  /** Random id also placed in the calendar link (utm_content) so Calendly's webhook can match the booking. */
  bookingReference?: string;
  /** The time the engineer booked on the mentor's calendar (ISO 8601). Required. */
  scheduledStart: string;
  scheduledEnd: string;
  timezone?: string;
}

export interface BookedSession {
  id: string;
  engineerId: string;
  engineerName: string;
  mentorId: string;
  mentorName: string;
  bookingProvider: string;
  externalBookingId: string | null;
  topic: string;
  context: string | null;
  experienceId: string | null;
  experienceTitle: string | null;
  scheduledStart: string;
  scheduledEnd: string;
  timezone: string;
  meetingUrl: string | null;
  status: "PENDING" | "SCHEDULED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
  canJoin: boolean;
  createdAt: string;
  priceMinor: number | null;
  currency: string | null;
  paymentStatus: "NONE" | "AWAITING" | "PAID" | "REFUNDED" | "REFUND_FAILED" | "EXPIRED";
  /** Where to pay, while the booking awaits payment (engineer only). */
  paymentUrl: string | null;
}

export const TOPIC_LABELS: Record<string, string> = {
  SYSTEM_DESIGN: "System Design",
  ARCHITECTURE: "Architecture",
  CODE_REVIEW: "Code Review",
  DEBUGGING: "Debugging",
  DATABASE_DESIGN: "Database Design",
  DISTRIBUTED_SYSTEMS: "Distributed Systems",
  CAREER: "Career Development",
  ENGINEERING_LEADERSHIP: "Engineering Leadership",
  OTHER: "Other",
};

export async function fetchPublishedMentors(): Promise<HumanMentor[]> {
  return fetchWithAuth("/mentors");
}

export async function fetchMentorById(id: string): Promise<HumanMentor> {
  return fetchWithAuth(`/mentors/${id}`);
}

export async function fetchMyMentorProfile(): Promise<HumanMentor> {
  return fetchWithAuth("/mentors/me");
}

export async function updateMentorProfile(payload: UpdateMentorProfilePayload): Promise<HumanMentor> {
  return fetchWithAuth("/mentors/me", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function connectScheduling(payload: ConnectSchedulingPayload): Promise<HumanMentor> {
  return fetchWithAuth("/mentors/me/scheduling/connect", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchBookingContext(mentorId: string): Promise<BookingContext> {
  return fetchWithAuth(`/mentors/${mentorId}/booking`);
}

export async function bookSession(mentorId: string, payload: CreateBookingPayload): Promise<BookedSession> {
  return fetchWithAuth(`/mentors/${mentorId}/book`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchEngineerSessions(): Promise<BookedSession[]> {
  return fetchWithAuth("/sessions");
}

export async function fetchSessionById(id: string): Promise<BookedSession> {
  return fetchWithAuth(`/sessions/${id}`);
}

export async function fetchMentorSessions(): Promise<BookedSession[]> {
  return fetchWithAuth("/mentor/sessions");
}
