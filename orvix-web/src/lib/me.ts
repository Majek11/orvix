"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";

export interface Me {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: "ENGINEER" | "REVIEWER" | "FACILITATOR" | "ADMIN";
  emailVerified: boolean;
  /** Engineers who haven't finished onboarding are sent there before the rest of the app. */
  onboardingCompleted: boolean;
}

// One request per page load; signing out is a full page load, which clears it.
let mePromise: Promise<Me | null> | null = null;

export function loadMe(): Promise<Me | null> {
  mePromise ??= fetchWithAuth<Me>("/auth/me").catch(() => null);
  return mePromise;
}

/** Forget the cached user after something it describes changed (e.g. onboarding was just completed). */
export function invalidateMe() {
  mePromise = null;
}

/** Only engineers go through onboarding: it chooses their company, team and first ticket. */
export function needsOnboarding(me: Me | null): boolean {
  return me !== null && me.role === "ENGINEER" && !me.onboardingCompleted;
}

/**
 * The signed-in user, or null while loading or if unknown. Only for deciding what to show:
 * the API checks permissions itself on every request.
 */
export function useMe(): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadMe().then((m) => {
      if (!cancelled) setMe(m);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return me;
}
