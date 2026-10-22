import { fetchWithAuth } from "@/lib/api";
import type { Page } from "@/lib/adminApi";

export type Tier = "UNRESTRICTED" | "FREE" | "PRO";

export interface BillingStatus {
  available: boolean;
  paidPlansStart: string | null;
  enforced: boolean;
  tier: Tier;
  subscription: {
    provider: "PAYSTACK" | "COMP";
    status: "ACTIVE" | "NON_RENEWING" | "PAST_DUE" | "CANCELLED";
    currentPeriodEnd: string | null;
    currency: string | null;
    amountMinor: number | null;
    canManage: boolean;
  } | null;
  prices: Record<string, number>;
  freeMentorReplies: number;
  proMentorReplies: number;
  payments: {
    id: string;
    kind: "SUBSCRIPTION" | "SESSION";
    status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
    amountMinor: number;
    currency: string;
    description: string | null;
    paidAt: string | null;
    createdAt: string;
  }[];
}

export interface AdminSubscriptionRow {
  userId: string;
  email: string | null;
  provider: "PAYSTACK" | "COMP";
  status: string;
  currentPeriodEnd: string | null;
  currency: string | null;
  amountMinor: number | null;
  note: string | null;
  updatedAt: string;
}

export interface AdminPaymentRow {
  id: string;
  userId: string | null;
  email: string | null;
  kind: string;
  status: string;
  amountMinor: number;
  currency: string;
  reference: string;
  description: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PayoutStatus {
  enabled: boolean;
  mentorSharePercent: number;
  account: { bankName: string; accountName: string; accountLast4: string; currency: string } | null;
}

export const billingApi = {
  banks: () => fetchWithAuth<{ name: string; code: string }[]>("/billing/banks"),
  payout: () => fetchWithAuth<PayoutStatus>("/billing/payout"),
  setupPayout: (bankCode: string, accountNumber: string) =>
    fetchWithAuth<PayoutStatus>("/billing/payout", { method: "PUT", body: JSON.stringify({ bankCode, accountNumber }) }),
  verifySessionPayment: (reference: string) =>
    fetchWithAuth<{ sessionId: string; status: string; paymentStatus: string }>("/billing/session-payments/verify", {
      method: "POST",
      body: JSON.stringify({ reference }),
    }),
  status: () => fetchWithAuth<BillingStatus>("/billing"),
  checkout: (currency: string) =>
    fetchWithAuth<{ authorizationUrl: string; reference: string }>("/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ currency }),
    }),
  verify: (reference: string) =>
    fetchWithAuth<BillingStatus>("/billing/verify", { method: "POST", body: JSON.stringify({ reference }) }),
  manageLink: () => fetchWithAuth<{ url: string }>("/billing/manage-link", { method: "POST" }),
  adminSubscriptions: (page: number) => fetchWithAuth<Page<AdminSubscriptionRow>>(`/admin/billing/subscriptions?page=${page}&size=25`),
  adminPayments: (page: number) => fetchWithAuth<Page<AdminPaymentRow>>(`/admin/billing/payments?page=${page}&size=25`),
};

const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$" };

/** 1000000 kobo -> "₦10,000"; 1000 cents -> "$10". */
export function formatMoney(minor: number, currency: string): string {
  const major = minor / 100;
  const digits = Number.isInteger(major) ? 0 : 2;
  const amount = major.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: 2 });
  return (SYMBOL[currency] ?? `${currency} `) + amount;
}

export function formatDay(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { dateStyle: "long" }) : "";
}
