"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Lock, ThumbsUp, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { getPeerQueue, type PeerQueue } from "@/lib/peerReviewApi";

function waitingFor(dateStr: string): string {
  const hours = Math.floor((Date.now() - new Date(dateStr).getTime()) / 3600000);
  if (hours < 1) return "Asked just now";
  if (hours < 24) return `Waiting ${hours}h`;
  return `Waiting ${Math.floor(hours / 24)}d`;
}

const humanise = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function PeerReviewsPage() {
  const [queue, setQueue] = useState<PeerQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPeerQueue()
      .then(setQueue)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  const header = (
    <PageHeader
      title="Peer reviews"
      description="Review other engineers' pull requests. Reading code and explaining what you'd change is half the job, and your advice helps them while they wait for a reviewer."
      actions={
        queue && queue.reviewsGiven > 0 ? (
          <span className="type-small flex items-center gap-3 text-muted-foreground">
            <span>
              <span className="type-h3 text-foreground">{queue.reviewsGiven}</span> given
            </span>
            <span className="flex items-center gap-1">
              <ThumbsUp className="size-3.5" />
              <span className="type-h3 text-foreground">{queue.ratedHelpful}</span> rated helpful
            </span>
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
            <Skeleton key={i} className="h-[120px] rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  if (error || !queue) {
    return (
      <PageBody>
        {header}
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Peer reviews couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  if (!queue.eligible) {
    return (
      <PageBody>
        {header}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Lock />
            </EmptyMedia>
            <EmptyTitle>Ship a ticket first</EmptyTitle>
            <EmptyDescription>{queue.notEligibleReason}</EmptyDescription>
          </EmptyHeader>
          <Link href="/journey/workspace" className={buttonVariants({ variant: "outline" })}>
            Go to your assignment
          </Link>
        </Empty>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {header}
      {queue.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckCircle2 />
            </EmptyMedia>
            <EmptyTitle>No one is waiting right now</EmptyTitle>
            <EmptyDescription>When an engineer asks for peer review, their pull request shows up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {queue.items.map((item) => (
            <li
              key={item.linkId}
              className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs md:flex-row md:items-center"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {item.companyName && (
                    <span className="type-small flex items-center gap-1.5 font-medium">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: item.brandColor ?? "var(--muted-foreground)" }} aria-hidden />
                      {item.companyName}
                    </span>
                  )}
                  {item.difficulty && <Badge variant="secondary">{humanise(item.difficulty)}</Badge>}
                  {item.round > 1 && <Badge variant="outline">Round {item.round}</Badge>}
                </div>
                <h2 className="type-h3 truncate">{item.ticketTitle}</h2>
                <p className="type-small flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                  <span>{item.authorName}</span>
                  <span>{waitingFor(item.requestedAt)}</span>
                  <span className="flex items-center gap-1">
                    <Users className="size-3.5" />
                    {item.reviewsSoFar === 0 ? "No peer reviews yet" : `${item.reviewsSoFar} of 2 peer reviews`}
                  </span>
                </p>
              </div>
              <Link href={`/peer-reviews/${item.linkId}`} className={buttonVariants()}>
                Review
                <ArrowRight data-icon="inline-end" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageBody>
  );
}
