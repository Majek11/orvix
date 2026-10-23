"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, ExternalLink, GitPullRequest, ShieldCheck } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  getReviewQueue,
  claimReview,
  type ReviewQueueItem,
} from "@/lib/reviewApi";

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return "Just submitted";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

type BadgeVariant = "secondary" | "alert" | "success" | "destructive" | "outline" | "default";

const STATE_CONFIG: Record<string, { label: string; variant: BadgeVariant }> = {
  PR_SUBMITTED: { label: "Pull request submitted", variant: "default" },
  UNDER_REVIEW: { label: "Under review", variant: "alert" },
  UPDATED: { label: "Updated", variant: "secondary" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "alert" },
  APPROVED: { label: "Approved", variant: "success" },
};

function humanize(value: string) {
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function ReviewQueuePage() {
  const router = useRouter();
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    getReviewQueue()
      .then(setQueue)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleClaim = async (item: ReviewQueueItem) => {
    setClaiming(item.linkId);
    try {
      await claimReview(item.linkId);
      router.push(`/reviewer/submit/${item.linkId}?assignmentId=${item.assignmentId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setClaiming(null);
    }
  };

  const handleReview = (item: ReviewQueueItem) => {
    router.push(`/reviewer/submit/${item.linkId}?assignmentId=${item.assignmentId}`);
  };

  // The queue endpoint refuses non-reviewers; explain that instead of showing a raw error.
  const notReviewer = !!error && /forbidden|permission|reviewer|403/i.test(error) && queue.length === 0;

  const header = (
    <PageHeader
      title="Review queue"
      description="Engineering submissions waiting for review. Claim one, read the pull request and give specific, useful feedback."
      actions={
        !loading && !notReviewer ? (
          <span className="type-small text-muted-foreground">
            <span className="type-h3 text-foreground">{queue.length}</span> waiting
          </span>
        ) : undefined
      }
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[150px] rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  if (notReviewer) {
    return (
      <PageBody>
        {header}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShieldCheck />
            </EmptyMedia>
            <EmptyTitle>The review queue is for reviewers</EmptyTitle>
            <EmptyDescription>Reviewers and facilitators see engineering submissions here. Your own reviews are under Reviews.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {header}

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {queue.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckCircle2 />
            </EmptyMedia>
            <EmptyTitle>The queue is clear</EmptyTitle>
            <EmptyDescription>No engineering submissions are waiting for review.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {queue.map((item) => {
            const st = STATE_CONFIG[item.workState] ?? { label: humanize(item.workState), variant: "secondary" as BadgeVariant };
            const context = [item.companyName, item.productName, item.sprintName, item.category, item.difficulty && humanize(item.difficulty)].filter(Boolean);
            return (
              <li key={item.linkId} className="flex flex-col justify-between gap-5 rounded-xl border bg-card p-5 shadow-xs md:flex-row md:items-start">
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <span className="type-small text-muted-foreground">Iteration {item.iterationNumber}</span>
                    <span className="type-small text-muted-foreground">{formatTimeAgo(item.submittedAt)}</span>
                  </div>
                  <h2 className="type-h3 truncate text-foreground">{item.workAssignmentTitle}</h2>
                  <p className="type-small text-muted-foreground">{context.join(" / ")}</p>
                  <div className="type-small flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                      <GitPullRequest className="size-3.5 shrink-0" />
                      <span className="type-code truncate">{item.repoFullName}</span>
                    </span>
                    <a href={item.prHtmlUrl} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1.5 font-medium text-link hover:underline">
                      <ExternalLink className="size-3.5 shrink-0" />
                      <span className="truncate">
                        PR #{item.prNumber}: {item.prTitle}
                      </span>
                    </a>
                  </div>
                </div>

                <div className="flex shrink-0 flex-row items-center justify-between gap-3 md:flex-col md:items-end">
                  <div className="flex flex-col md:items-end">
                    <span className="type-small font-medium text-foreground">{item.engineerName}</span>
                    <span className="type-small text-muted-foreground">{item.teamName}</span>
                  </div>
                  {item.workState === "UNDER_REVIEW" ? (
                    <Button onClick={() => handleReview(item)}>
                      Continue review
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  ) : (
                    <Button onClick={() => handleClaim(item)} disabled={claiming === item.linkId}>
                      {claiming === item.linkId && <Spinner data-icon="inline-start" />}
                      {claiming === item.linkId ? "Claiming" : "Claim and review"}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageBody>
  );
}
