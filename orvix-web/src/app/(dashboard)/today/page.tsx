"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, FileText, GitPullRequest, Hammer, Hourglass, MessageSquareQuote, Scale, Siren } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useStoredUserName } from "@/lib/useStoredUserName";

type ActionKind = "INCIDENT" | "REVISION" | "ASSIGNMENT" | "NEXT_TICKET" | "SCENARIO";
type ItemKind = "PULL_REQUEST" | "DECISION" | "SUBMISSION";

interface TodayData {
  nextAction: { kind: ActionKind; title: string; detail: string | null; href: string; cta: string } | null;
  inReview: { kind: ItemKind; title: string; since: string | null; href: string }[];
  latestFeedback: { kind: ItemKind; title: string; verdict: string; improvement: string | null; reviewedAt: string | null; href: string } | null;
}

const ACTION_META: Record<ActionKind, { label: string; icon: LucideIcon; badge: "alert" | "secondary" }> = {
  INCIDENT: { label: "Incident in progress", icon: Siren, badge: "alert" },
  REVISION: { label: "Changes requested", icon: GitPullRequest, badge: "alert" },
  ASSIGNMENT: { label: "Your assignment", icon: Hammer, badge: "secondary" },
  NEXT_TICKET: { label: "Next ticket", icon: Hammer, badge: "secondary" },
  SCENARIO: { label: "Next scenario", icon: FileText, badge: "secondary" },
};

const ITEM_META: Record<ItemKind, { label: string; icon: LucideIcon }> = {
  PULL_REQUEST: { label: "Pull request", icon: GitPullRequest },
  DECISION: { label: "Decision record", icon: Scale },
  SUBMISSION: { label: "Scenario", icon: FileText },
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** "2 days ago", "3 hours ago", "just now". */
function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

function verdictTone(verdict: string): "success" | "alert" | "secondary" {
  const v = verdict.toLowerCase();
  if (v.includes("approved") || v.includes("accepted")) return "success";
  if (v.includes("changes") || v.includes("concern") || v.includes("rejected")) return "alert";
  return "secondary";
}

export default function TodayPage() {
  const firstName = useStoredUserName().split(/\s+/)[0] || "";
  const [data, setData] = useState<TodayData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (fetchWithAuth("/today") as Promise<TodayData>)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load your day."));
  }, []);

  const header = (
    <PageHeader
      title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
      description="One thing to do next, what's waiting on a reviewer, and what to improve."
    />
  );

  if (error) {
    return (
      <PageBody>
        {header}
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  if (!data) {
    return (
      <PageBody>
        {header}
        <Skeleton className="h-56 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </PageBody>
    );
  }

  const action = data.nextAction;
  const meta = action ? ACTION_META[action.kind] : null;

  return (
    <PageBody>
      {header}

      {/* 1. Up next */}
      <section aria-labelledby="up-next">
        <h2 id="up-next" className="sr-only">Up next</h2>
        {action && meta ? (
          <Card className={cn("overflow-hidden", (action.kind === "INCIDENT" || action.kind === "REVISION") && "border-alert/40")}>
            <CardHeader className="gap-3">
              <div className="flex items-center gap-2">
                <span className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <meta.icon className="size-4" />
                </span>
                <Badge variant={meta.badge}>{meta.label}</Badge>
              </div>
              <h3 className="type-h2 text-foreground">{action.title}</h3>
              {action.detail && <CardDescription className="type-body line-clamp-3 max-w-[70ch]">{action.detail}</CardDescription>}
            </CardHeader>
            <CardFooter>
              <Link href={action.href} className={cn(buttonVariants({ size: "lg" }))}>
                {action.cta}
                <ArrowRight data-icon="inline-end" />
              </Link>
            </CardFooter>
          </Card>
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCircle2 />
              </EmptyMedia>
              <EmptyTitle>You&apos;re all caught up</EmptyTitle>
              <EmptyDescription>Nothing is waiting on you right now. Pick up an architecture decision or join a track.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row justify-center gap-2">
              <Link href="/decisions" className={cn(buttonVariants())}>Browse decisions</Link>
              <Link href="/journey/catalog" className={cn(buttonVariants({ variant: "outline" }))}>View tracks</Link>
            </EmptyContent>
          </Empty>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 2. Waiting on a reviewer */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Hourglass className="size-4 text-muted-foreground" />
              Waiting on a reviewer
            </CardTitle>
            <CardDescription>Work you&apos;ve submitted. You&apos;ll get an email when a review arrives.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.inReview.length === 0 ? (
              <p className="type-small text-muted-foreground">Nothing in review. Submitted work shows up here until it&apos;s reviewed.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {data.inReview.map((item) => {
                  const Icon = ITEM_META[item.kind].icon;
                  return (
                    <li key={`${item.kind}-${item.href}`}>
                      <Link href={item.href} className="group flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="type-small truncate font-medium text-foreground group-hover:underline">{item.title}</span>
                          <span className="text-[12px] text-muted-foreground">
                            {ITEM_META[item.kind].label}
                            {item.since && ` · submitted ${timeAgo(item.since)}`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* 3. One thing to improve */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareQuote className="size-4 text-muted-foreground" />
              From your latest review
            </CardTitle>
            {data.latestFeedback && (
              <CardDescription>
                {ITEM_META[data.latestFeedback.kind].label} · {data.latestFeedback.title}
                {data.latestFeedback.reviewedAt && ` · ${timeAgo(data.latestFeedback.reviewedAt)}`}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data.latestFeedback ? (
              <>
                <Badge variant={verdictTone(data.latestFeedback.verdict)} className="w-fit">{data.latestFeedback.verdict}</Badge>
                {data.latestFeedback.improvement && (
                  <blockquote className="type-body border-l-2 border-primary pl-4 text-foreground">{data.latestFeedback.improvement}</blockquote>
                )}
                <Link href={data.latestFeedback.href} className="type-small w-fit text-link underline underline-offset-4">
                  Read the full review
                </Link>
              </>
            ) : (
              <p className="type-small flex items-start gap-2 text-muted-foreground">
                <Compass className="mt-0.5 size-4 shrink-0" />
                Your first review will appear here, with the one thing it suggests you work on next.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </PageBody>
  );
}
