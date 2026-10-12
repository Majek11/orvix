"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";

interface PendingReview {
  submissionId: string;
  experienceTitle: string;
  experiencePrompt: string;
  submissionContent: string;
  submittedAt: string;
}

export default function ReviewSubmissionPage() {
  const router = useRouter();
  const params = useParams();
  const submissionId = params.submissionId as string;
  
  const [submission, setSubmission] = useState<PendingReview | null>(null);
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchWithAuth(`/reviews/pending`)
      .then((data: PendingReview[]) => {
        const found = data.find(s => s.submissionId === submissionId);
        if (found) {
          setSubmission(found);
        } else {
          setError("Submission not found or already reviewed.");
        }
      })
      .catch(err => setError(err.message));
  }, [submissionId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;
    
    setIsSubmitting(true);
    setError("");
    
    try {
      await fetchWithAuth(`/reviews/submissions/${submissionId}`, {
        method: "POST",
        body: JSON.stringify({ feedback }),
      });
      
      router.push('/reviews');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setIsSubmitting(false);
    }
  };

  const back = (
    <Button variant="ghost" onClick={() => router.push("/reviews")}>
      <ArrowLeft data-icon="inline-start" />
      All reviews
    </Button>
  );

  // Load failures (submission missing or already reviewed) replace the page.
  if (error && !submission) {
    return (
      <PageBody>
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>This submission isn&apos;t available</EmptyTitle>
            <EmptyDescription>{error}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => router.push("/reviews")}>
              Back to reviews
            </Button>
          </EmptyContent>
        </Empty>
      </PageBody>
    );
  }

  if (!submission) {
    return (
      <PageBody>
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </PageBody>
    );
  }

  return (
    <PageBody>
      <PageHeader
        title={submission.experienceTitle}
        description="Review another engineer's proposal. Point out trade-offs, bottlenecks or security gaps they may have missed."
        actions={back}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Scenario</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="type-body whitespace-pre-wrap text-muted-foreground">{submission.experiencePrompt}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Their proposal</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="type-code whitespace-pre-wrap text-foreground">{submission.submissionContent}</p>
            </CardContent>
          </Card>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 md:sticky md:top-20 md:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Your feedback</CardTitle>
              <CardDescription>Be specific: name the part of the proposal and what would make it stronger.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Feedback not sent</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Field>
                <FieldLabel htmlFor="feedback">Feedback</FieldLabel>
                <Textarea
                  id="feedback"
                  placeholder="Write your technical feedback here"
                  className="min-h-[320px]"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  required
                />
                <FieldDescription>The author sees this feedback with their submission.</FieldDescription>
              </Field>
              <Button type="submit" size="lg" disabled={isSubmitting || !feedback.trim()}>
                {isSubmitting && <Spinner data-icon="inline-start" />}
                {isSubmitting ? "Sending feedback" : "Send feedback"}
              </Button>
            </CardContent>
          </Card>
        </form>
      </div>
    </PageBody>
  );
}
