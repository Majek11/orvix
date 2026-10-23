"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Clock, PartyPopper } from "lucide-react";
import { getReviewHistory, resubmitWork, type EngineeringReviewDTO } from "@/lib/reviewApi";
import { getWorkState } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface Props {
  assignmentId: string;
}

const DIMENSION_LABELS: Record<string, string> = {
  CORRECTNESS: "Correctness",
  ARCHITECTURE: "Architecture",
  API_DESIGN: "API design",
  ERROR_HANDLING: "Error handling",
  SECURITY: "Security",
  TESTING: "Testing",
  PERFORMANCE: "Performance",
  MAINTAINABILITY: "Maintainability",
  ENGINEERING_DECISIONS: "Engineering decisions",
  EDGE_CASES: "Edge cases",
};

const DIMENSION_STATUS: Record<string, { label: string; variant: "success" | "alert" | "destructive" | "secondary" }> = {
  SATISFIED: { label: "Satisfied", variant: "success" },
  NEEDS_IMPROVEMENT: { label: "Needs work", variant: "alert" },
  CRITICAL_CONCERN: { label: "Critical", variant: "destructive" },
  NOT_APPLICABLE: { label: "Not applicable", variant: "secondary" },
  NOT_EVALUATED: { label: "Not evaluated", variant: "secondary" },
};

function DecisionBadge({ decision }: { decision: string }) {
  if (decision === "APPROVED") return <Badge variant="success">Approved</Badge>;
  if (decision === "CHANGES_REQUESTED") return <Badge variant="alert">Changes requested</Badge>;
  return <Badge variant="secondary">Comment</Badge>;
}

function FeedbackList({ label, items, className }: { label: string; items: string[]; className?: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h4 className={cn("type-label", className)}>{label}</h4>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, i) => (
          <li key={i} className="type-small flex items-start gap-2">
            <span className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewCard({ review, isLatest }: { review: EngineeringReviewDTO; isLatest: boolean }) {
  const [expanded, setExpanded] = useState(isLatest);

  return (
    <div className={cn("rounded-xl border", isLatest ? "bg-card shadow-xs" : "bg-surface")}>
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-label">Review {review.iterationNumber}</span>
          <DecisionBadge decision={review.decision} />
          {isLatest && <Badge variant="outline">Latest</Badge>}
        </div>
        <div className="type-small flex items-center gap-3 text-muted-foreground">
          <span>{review.reviewerName}</span>
          <span>{new Date(review.createdAt).toLocaleDateString()}</span>
          <ChevronDown className={cn("size-4 transition-transform duration-150 ease-snappy", expanded && "rotate-180")} />
        </div>
      </button>

      {expanded && (
        <div className="flex flex-col gap-6 border-t p-4 pb-6">
          <div className="flex flex-col gap-2">
            <h4 className="type-label">Overall assessment</h4>
            <p className="type-body">{review.overallAssessment}</p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <FeedbackList label="Strengths" items={review.strengths} className="text-success-foreground" />
            <FeedbackList label="Concerns" items={review.concerns} className="text-alert-foreground" />
            <FeedbackList label="Questions" items={review.questions} className="text-link" />
            <FeedbackList label="Suggestions" items={review.suggestions} />
          </div>

          {review.requiredChanges && review.requiredChanges.length > 0 && (
            <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <h4 className="type-label text-destructive">Required changes</h4>
              <ul className="flex flex-col gap-1.5">
                {review.requiredChanges.map((item, i) => (
                  <li key={i} className="type-small flex items-start gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <FeedbackList label="Optional improvements" items={review.optionalImprovements} className="text-muted-foreground" />

          {review.dimensions && review.dimensions.length > 0 && (
            <div className="flex flex-col gap-3">
              <h4 className="type-label">Engineering dimensions</h4>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {review.dimensions.map((dim) => {
                  const status = DIMENSION_STATUS[dim.status] ?? DIMENSION_STATUS.NOT_EVALUATED;
                  return (
                    <div key={dim.dimension} className="flex items-start justify-between gap-3 rounded-lg border bg-surface p-3">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="type-small font-medium">{DIMENSION_LABELS[dim.dimension] || dim.dimension}</span>
                        {dim.notes && <span className="type-small text-muted-foreground">{dim.notes}</span>}
                      </div>
                      <Badge variant={status.variant} className="shrink-0">
                        {status.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {review.fileComments && review.fileComments.length > 0 && (
            <div className="flex flex-col gap-3">
              <h4 className="type-label">Code comments</h4>
              <ul className="flex flex-col gap-3">
                {review.fileComments.map((c) => (
                  <li key={c.id} className="flex flex-col gap-1.5 rounded-lg border bg-card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="type-code rounded-sm bg-muted px-1.5 py-0.5">{c.filePath}</span>
                      {c.lineRange && <span className="type-code text-muted-foreground">Lines {c.lineRange}</span>}
                    </div>
                    {c.concern && (
                      <p className="type-small">
                        <span className="font-medium text-alert-foreground">Concern:</span> {c.concern}
                      </p>
                    )}
                    {c.question && (
                      <p className="type-small">
                        <span className="font-medium text-link">Question:</span> {c.question}
                      </p>
                    )}
                    {c.suggestion && (
                      <p className="type-small">
                        <span className="font-medium">Suggestion:</span> {c.suggestion}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function EngineerReviewPanel({ assignmentId }: Props) {
  const [reviews, setReviews] = useState<EngineeringReviewDTO[]>([]);
  const [workState, setWorkState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [resubmitting, setResubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!assignmentId) return;
    Promise.all([
      getReviewHistory(assignmentId),
      getWorkState(assignmentId).catch(() => null),
    ])
      .then(([revs, state]) => {
        setReviews(revs);
        setWorkState(state?.workState || null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [assignmentId]);

  const handleResubmit = async () => {
    setResubmitting(true);
    setError(null);
    try {
      await resubmitWork(assignmentId);
      setWorkState("UPDATED");
      setSuccess("Your work is marked as updated and is back in the review queue.");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Couldn't mark your work as updated.");
    } finally {
      setResubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Clock />
          </EmptyMedia>
          <EmptyTitle>Waiting for review</EmptyTitle>
          <EmptyDescription>A reviewer will go through your pull request and leave structured feedback here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const latestReview = reviews[reviews.length - 1];
  const changesRequested = workState === "CHANGES_REQUESTED" || latestReview.decision === "CHANGES_REQUESTED";
  const isApproved = workState === "APPROVED" || latestReview.decision === "APPROVED";
  const hasResubmitted = workState === "UPDATED";

  return (
    <div className="flex flex-col gap-6">
      {isApproved && (
        <Alert className="border-success/30 bg-success-soft">
          <PartyPopper className="text-success-foreground" />
          <AlertTitle className="text-success-foreground">Approved</AlertTitle>
          <AlertDescription>Your implementation was approved. You can see it in your activity.</AlertDescription>
        </Alert>
      )}

      {changesRequested && !hasResubmitted && !isApproved && (
        <Alert className="border-alert/40 bg-alert-soft">
          <AlertTitle className="text-alert-foreground">Changes requested</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>Read the feedback below, update your implementation on GitHub, then mark it as updated.</span>
            <Button size="sm" onClick={handleResubmit} disabled={resubmitting}>
              {resubmitting && <Spinner data-icon="inline-start" />}
              {resubmitting ? "Marking as updated" : "Mark as updated"}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {hasResubmitted && !isApproved && (
        <Alert>
          <AlertTitle>Back in the review queue</AlertTitle>
          <AlertDescription>Your work is marked as updated and is waiting for another review.</AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="border-success/30 bg-success-soft">
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      <section className="flex flex-col gap-3">
        <h3 className="type-h3">
          Review history <span className="type-small font-normal text-muted-foreground">({reviews.length} {reviews.length === 1 ? "round" : "rounds"})</span>
        </h3>
        <div className="flex flex-col gap-3">
          {[...reviews].reverse().map((review, idx) => (
            <ReviewCard key={review.id} review={review} isLatest={idx === 0} />
          ))}
        </div>
      </section>
    </div>
  );
}
