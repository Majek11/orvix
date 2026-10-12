"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MessageSquareText } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useStoredUserName } from "@/lib/useStoredUserName";

interface ExperienceSummary {
  id: string;
  title: string;
  completed: boolean;
}

interface ReceivedReview {
  reviewId: string;
  experienceTitle: string;
  feedback: string;
  reviewedAt: string;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function WelcomePage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const firstName = useStoredUserName().split(/\s+/)[0] || "";
  const [completedCount, setCompletedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [latestReview, setLatestReview] = useState<ReceivedReview | null>(null);
  const [nextExperienceId, setNextExperienceId] = useState<string | null>(null);
  const [nextExperienceTitle, setNextExperienceTitle] = useState<string>("No active scenarios");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetchWithAuth('/experiences') as Promise<ExperienceSummary[]>,
      (fetchWithAuth('/reviews/received') as Promise<ReceivedReview[]>).catch(() => [] as ReceivedReview[]),
    ])
    .then(([experiences, reviews]) => {
      setTotalCount(experiences.length);
      setCompletedCount(experiences.filter((exp) => exp.completed).length);

      // Find first incomplete experience
      const nextExp = experiences.find((exp) => !exp.completed);
      if (nextExp) {
        setNextExperienceId(nextExp.id);
        setNextExperienceTitle(nextExp.title);
      }

      const newest = [...reviews].sort((a, b) => (b.reviewedAt || "").localeCompare(a.reviewedAt || ""))[0];
      setLatestReview(newest ?? null);
      setLoaded(true);
    })
    .catch(err => {
      if (err.message.includes('failed') || err.message.includes('token')) {
        router.push('/login');
      } else {
        setError(err.message);
      }
    });
  }, [router]);

  if (error) {
    return (
      <PageBody>
        <Alert variant="destructive">
          <AlertTitle>Your overview could not load</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  if (!loaded) {
    return (
      <PageBody>
        <Skeleton className="h-10 w-72 rounded-lg" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <PageBody>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description="Here is where you are and what to do next."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Up next */}
        <Card className="border-primary/30">
          <CardHeader>
            <CardDescription>Up next</CardDescription>
            <CardTitle className="type-h2">{nextExperienceTitle}</CardTitle>
          </CardHeader>
          <CardContent className="flex-1">
            <p className="type-body text-muted-foreground">
              {nextExperienceId
                ? "Your next scenario. Read the brief, make your decisions and submit your work for review."
                : "You have completed every available scenario. New ones appear as you join tracks."}
            </p>
          </CardContent>
          <CardFooter>
            <Button
              size="lg"
              onClick={() => nextExperienceId && router.push(`/experiences/${nextExperienceId}`)}
              disabled={!nextExperienceId}
            >
              {nextExperienceId ? "Open scenario" : "All completed"}
              {nextExperienceId && <ArrowRight data-icon="inline-end" />}
            </Button>
          </CardFooter>
        </Card>

        {/* Progress */}
        <Card>
          <CardHeader>
            <CardDescription>Your progress</CardDescription>
            <CardTitle className="type-h2">
              {completedCount} of {totalCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Scenarios completed" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
            <p className="type-small text-muted-foreground">
              {completedCount === 0 ? "Just getting started. Complete a scenario to see it here." : "Scenarios completed"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent feedback */}
      <section className="flex flex-col gap-3">
        <h2 className="type-h3">Recent feedback</h2>
        {latestReview ? (
          <Card>
            <CardHeader>
              <CardDescription>{latestReview.experienceTitle}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="type-body line-clamp-3 text-foreground">&ldquo;{latestReview.feedback}&rdquo;</p>
            </CardContent>
            <CardFooter>
              <Link href="/reviews" className={cn(buttonVariants({ variant: "link" }), "px-0")}>
                Read the full review
              </Link>
            </CardFooter>
          </Card>
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareText />
              </EmptyMedia>
              <EmptyTitle>No feedback yet</EmptyTitle>
              <EmptyDescription>Complete a scenario and your first review will appear here.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </section>
    </PageBody>
  );
}
