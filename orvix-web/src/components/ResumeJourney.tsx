"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ResumeState {
  milestone: string;
  description: string;
  url: string;
  resourceId: string | null;
}

export function ResumeJourney() {
  const [resumeState, setResumeState] = useState<ResumeState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWithAuth("/journey/resume")
      .then(data => {
        setResumeState(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <Skeleton className="h-[104px] w-full rounded-xl" />;
  }

  if (!resumeState || resumeState.milestone === "unknown") {
    return null;
  }

  return (
    <div className="flex flex-col justify-between gap-5 rounded-xl border border-primary/20 bg-accent p-6 sm:flex-row sm:items-center">
      <div className="flex flex-col gap-1">
        <span className="type-label text-accent-foreground">Pick up where you left off</span>
        <h3 className="type-h3 text-foreground">{resumeState.description}</h3>
      </div>
      <Link
        href={resumeState.url}
        onClick={() => {
          fetchWithAuth("/journey/milestone", {
            method: "POST",
            body: JSON.stringify({ milestone: "journey_resumed", resourceId: resumeState.resourceId })
          }).catch(() => {});
        }}
        className={cn(buttonVariants(), "shrink-0")}
      >
        Continue
        <ArrowRight data-icon="inline-end" />
      </Link>
    </div>
  );
}
