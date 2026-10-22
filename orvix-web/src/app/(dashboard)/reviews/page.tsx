"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Inbox, MessageSquareText } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

interface PendingReview {
  submissionId: string;
  experienceTitle: string;
  experiencePrompt: string;
  submissionContent: string;
  submittedAt: string;
}

interface ReceivedReview {
  reviewId: string;
  experienceTitle: string;
  submissionContent: string;
  feedback: string;
  reviewedAt: string;
}

export default function ReviewsPage() {
  const [activeTab, setActiveTab] = useState<'pending' | 'received'>('received');
  const [pending, setPending] = useState<PendingReview[]>([]);
  // Only reviewers may see other engineers' submissions; the API refuses the queue for everyone else.
  const [canReview, setCanReview] = useState(false);
  const [received, setReceived] = useState<ReceivedReview[]>([]);
  const [loading, setLoading] = useState(true);
  // Record the "review received" milestone once per visit.
  const hasTrackedReview = useRef(false);
  const router = useRouter();

  useEffect(() => {
    Promise.allSettled([
      fetchWithAuth('/reviews/pending'),
      fetchWithAuth('/reviews/received')
    ])
    .then(([pendingResult, receivedResult]) => {
      if (pendingResult.status === 'fulfilled') {
        setPending(pendingResult.value);
        setCanReview(true);
        setActiveTab('pending');
      }
      if (receivedResult.status === 'fulfilled') {
        setReceived(receivedResult.value);
      } else if (receivedResult.reason?.message?.includes('token')) {
        router.push('/login');
        return;
      }
      setLoading(false);
    });
  }, [router]);

  useEffect(() => {
    if (activeTab === 'received' && received.length > 0 && !hasTrackedReview.current) {
      fetchWithAuth("/journey/milestone", {
        method: "POST",
        body: JSON.stringify({ milestone: "review_received", resourceId: received[0].reviewId })
      }).catch(() => {});
      hasTrackedReview.current = true;
    }
  }, [activeTab, received]);

  const header = (
    <PageHeader
      title="Reviews"
      description={canReview
        ? "Feedback on your own submissions, and submissions waiting for your review."
        : "Feedback reviewers have given on your submissions."}
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <Skeleton className="h-8 w-64 rounded-lg" />
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[120px] rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {header}

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "pending" | "received")}>
        <TabsList>
          {canReview && (
          <TabsTrigger value="pending">
            Waiting for your review
            {pending.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {pending.length}
              </Badge>
            )}
          </TabsTrigger>
          )}
          <TabsTrigger value="received">Feedback you received</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="flex flex-col gap-3 pt-4">
          {pending.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox />
                </EmptyMedia>
                <EmptyTitle>Nothing to review right now</EmptyTitle>
                <EmptyDescription>Submissions from other engineers appear here when they need a review.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            pending.map((p) => (
              <div
                key={p.submissionId}
                className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs md:flex-row md:items-center"
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <Badge variant="alert" className="w-fit">
                    Needs review
                  </Badge>
                  <h2 className="type-h3 text-foreground">{p.experienceTitle}</h2>
                  <p className="type-small line-clamp-2 max-w-2xl text-muted-foreground">{p.submissionContent}</p>
                </div>
                <Link href={`/reviews/${p.submissionId}`} className={cn(buttonVariants(), "shrink-0")}>
                  Review submission
                </Link>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="received" className="flex flex-col gap-4 pt-4">
          {received.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquareText />
                </EmptyMedia>
                <EmptyTitle>No feedback yet</EmptyTitle>
                <EmptyDescription>Complete a scenario and your first review will appear here.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Link href="/experiences" className={cn(buttonVariants({ variant: "outline" }))}>
                  Browse scenarios
                </Link>
              </EmptyContent>
            </Empty>
          ) : (
            received.map((r) => (
              <Card key={r.reviewId}>
                <CardHeader>
                  <CardTitle>{r.experienceTitle}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2 rounded-lg border bg-muted p-4">
                    <span className="type-label text-muted-foreground">Your submission</span>
                    <p className="type-code whitespace-pre-wrap text-foreground">{r.submissionContent}</p>
                  </div>
                  <div className="flex flex-col gap-2 border-l-2 border-primary pl-4">
                    <span className="type-label text-link">Reviewer feedback</span>
                    <p className="type-body whitespace-pre-wrap text-foreground">{r.feedback}</p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}
