"use client";

import { useEffect, useState } from "react";
import { FileCode2, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  getPeerReviewsFor,
  ratePeerReview,
  requestPeerReview,
  withdrawPeerReview,
  type PeerAuthorView,
  type PeerReview,
} from "@/lib/peerReviewApi";
import { cn } from "@/lib/utils";

function Section({ label, text }: { label: string; text: string | null }) {
  if (!text) return null;
  return (
    <div className="flex flex-col gap-1">
      <span className="type-label text-muted-foreground">{label}</span>
      <p className="type-small whitespace-pre-wrap text-foreground">{text}</p>
    </div>
  );
}

/** One peer review: the reviewer's take, their notes and line comments, and (for the author) a rating. */
export function PeerReviewCard({
  review,
  onRate,
  rating,
}: {
  review: PeerReview;
  onRate?: (helpful: boolean) => void;
  rating?: boolean;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{review.reviewerName}</CardTitle>
          <div className="flex items-center gap-2">
            <span className="type-small text-muted-foreground">Round {review.round}</span>
            {review.helpful === true && <Badge variant="success">Helpful</Badge>}
            {review.helpful === false && <Badge variant="secondary">Not helpful</Badge>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="type-body whitespace-pre-wrap">{review.summary}</p>
        <Section label="What works well" text={review.strengths} />
        <Section label="What they'd change" text={review.suggestions} />
        <Section label="Questions" text={review.questions} />
        {review.fileComments.length > 0 && (
          <ul className="flex flex-col gap-2 border-t pt-3">
            {review.fileComments.map((c, i) => (
              <li key={i} className="flex flex-col gap-1 rounded-lg bg-surface p-3">
                <span className="type-code flex items-center gap-1.5 text-muted-foreground">
                  <FileCode2 className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {c.path}
                    {c.line ? `:${c.line}` : ""}
                  </span>
                </span>
                <span className="type-small whitespace-pre-wrap">{c.comment}</span>
              </li>
            ))}
          </ul>
        )}
        {onRate && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <span className="type-small text-muted-foreground">Was this review useful?</span>
            <Button
              size="sm"
              variant={review.helpful === true ? "default" : "outline"}
              disabled={rating}
              onClick={() => onRate(true)}
              aria-pressed={review.helpful === true}
            >
              <ThumbsUp data-icon="inline-start" />
              Helpful
            </Button>
            <Button
              size="sm"
              variant={review.helpful === false ? "default" : "outline"}
              disabled={rating}
              onClick={() => onRate(false)}
              aria-pressed={review.helpful === false}
            >
              <ThumbsDown data-icon="inline-start" />
              Not helpful
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Peer review on the author's assignment: ask other engineers to look at the pull request, read their
 * reviews and rate them. With {@code readOnly}, a reviewer sees the same reviews as context.
 */
export function PeerReviewPanel({ assignmentId, readOnly = false }: { assignmentId: string; readOnly?: boolean }) {
  const [view, setView] = useState<PeerAuthorView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!assignmentId) return;
    getPeerReviewsFor(assignmentId)
      .then(setView)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [assignmentId]);

  const toggle = async () => {
    if (!view) return;
    setBusy(true);
    setError(null);
    try {
      setView(view.requested ? await withdrawPeerReview(assignmentId) : await requestPeerReview(assignmentId));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const rate = async (id: string, helpful: boolean) => {
    setRating(id);
    try {
      const updated = await ratePeerReview(id, helpful);
      setView((v) => (v ? { ...v, reviews: v.reviews.map((r) => (r.id === id ? updated : r)) } : v));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRating(null);
    }
  };

  if (loading) return <Skeleton className="h-28 w-full rounded-xl" />;
  if (!view) return error ? <p className="type-small text-muted-foreground">Peer reviews couldn&apos;t be loaded.</p> : null;
  if (readOnly && view.reviews.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {readOnly ? (
        <div className="flex flex-col gap-1">
          <h2 className="type-h3">Peer reviews</h2>
          <p className="type-small text-muted-foreground">What other engineers said about this pull request. Advice only; your review decides.</p>
        </div>
      ) : (
        <Card className={cn(view.requested && "border-primary/30")}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="size-4 text-muted-foreground" />
              Peer review
            </CardTitle>
            <CardDescription>
              {view.requested
                ? "Engineers who have shipped work on Orvix can read your pull request and leave advice. Up to two reviews per round."
                : "Ask other engineers to review your pull request while you wait. They'll see your code, the ticket and your description, but not your email. Their advice doesn't approve or block your work; an Orvix reviewer still makes the call."}
            </CardDescription>
          </CardHeader>
          {(view.requested || view.canRequest) && (
            <CardContent>
              <Button variant={view.requested ? "outline" : "default"} onClick={toggle} disabled={busy}>
                {busy && <Spinner data-icon="inline-start" />}
                {view.requested ? "Stop peer review" : "Ask for peer review"}
              </Button>
            </CardContent>
          )}
        </Card>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {view.reviews.length > 0 ? (
        <div className="flex flex-col gap-3">
          {view.reviews.map((r) => (
            <PeerReviewCard key={r.id} review={r} rating={rating === r.id} onRate={readOnly ? undefined : (h) => rate(r.id, h)} />
          ))}
        </div>
      ) : (
        view.requested && <p className="type-small text-muted-foreground">No peer reviews yet. You&apos;ll get an email when one arrives.</p>
      )}
    </div>
  );
}
