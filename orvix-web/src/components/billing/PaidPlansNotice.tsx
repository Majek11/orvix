"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { billingApi, formatDay } from "@/lib/billingApi";

const DISMISSED_KEY = "orvix:paid-plans-notice-dismissed";

/**
 * The advance notice the Terms promise: shown while a paid-plans start date is set and still ahead.
 * Dismissible per browser; it comes back if the date changes.
 */
export function PaidPlansNotice() {
  const [start, setStart] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    billingApi
      .status()
      .then((s) => {
        if (cancelled || !s.available || s.tier === "PRO" || !s.paidPlansStart) return;
        if (new Date(s.paidPlansStart) <= new Date()) return;
        let dismissed: string | null = null;
        try {
          dismissed = localStorage.getItem(DISMISSED_KEY);
        } catch {
          // Storage can be unavailable (private mode); then the notice just stays.
        }
        if (dismissed !== s.paidPlansStart) setStart(s.paidPlansStart);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!start) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, start);
    } catch {
      // Ignore: dismissal lasts for this page view only.
    }
    setStart(null);
  };

  return (
    <div role="status" className="type-small flex items-center gap-3 border-b bg-muted px-4 py-2 sm:px-6">
      <p className="flex-1 text-foreground">
        Paid plans start on {formatDay(start)}. Until then everything stays free.{" "}
        <Link href="/billing" className="font-medium text-link underline-offset-4 hover:underline">
          See what changes
        </Link>
      </p>
      <Button variant="ghost" size="icon-xs" onClick={dismiss} aria-label="Dismiss notice">
        <X />
      </Button>
    </div>
  );
}
