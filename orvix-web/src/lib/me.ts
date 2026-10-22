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
}

// One request per page load; signing out is a full page load, which clears it.
let mePromise: Promise<Me | null> | null = null;

function loadMe(): Promise<Me | null> {
  mePromise ??= fetchWithAuth<Me>("/auth/me").catch(() => null);
  return mePromise;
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
