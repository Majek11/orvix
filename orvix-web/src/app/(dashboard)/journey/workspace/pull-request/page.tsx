"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { GitBranch, GitCommitHorizontal } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

const PR_STATUS: Record<string, { label: string; variant: "success" | "alert" | "secondary" }> = {
  APPROVED: { label: "Approved", variant: "success" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "alert" },
  IN_REVIEW: { label: "In review", variant: "secondary" },
  OPEN: { label: "Open", variant: "secondary" },
};

const humanise = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** The engineer's contribution (simulated pull request), as returned by /journey/contributions. */
interface PullRequestData {
  id: string;
  status: string;
  branch: string;
  title: string;
  description: string;
  commitReference: string;
}

interface PullRequestReviewComment {
  id: string;
  content: string;
}

interface PullRequestReviewData {
  id: string;
  reviewer: string;
  decision: string;
  summary: string;
  comments?: PullRequestReviewComment[];
}

export default function PullRequestPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [prData, setPrData] = useState<PullRequestData | null>(null);
  const [reviews, setReviews] = useState<PullRequestReviewData[]>([]);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    branch: "",
    commitReference: "",
    pullRequestTitle: "",
    pullRequestDescription: ""
  });

  const [revisionData, setRevisionData] = useState({
    commitReference: "",
    notes: ""
  });


  const loadReviews = async (prId: string) => {
    try {
      const revs = await fetchWithAuth(`/journey/pull-requests/${prId}/reviews`);
      setReviews(revs || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    // Check if PR exists
    fetchWithAuth("/journey/contributions")
      .then(async (res) => {
        if (res) {
          setPrData(res);
          await loadReviews(res.id);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    
    try {
      const result = await fetchWithAuth("/journey/contributions", {
        method: "POST",
        body: JSON.stringify(formData)
      });
      setPrData(result);
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || "Failed to submit PR");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateReview = async () => {
    if (!prData) return;
    setSubmitting(true);
    try {
      await fetchWithAuth(`/journey/pull-requests/${prData.id}/reviews/simulate`, {
        method: "POST",
        body: JSON.stringify({}) // Empty body for POST
      });
      await loadReviews(prData.id);
      
      // Reload PR to get updated status
      const updatedPr = await fetchWithAuth("/journey/contributions");
      setPrData(updatedPr);
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || "Failed to simulate review");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prData) return;
    setSubmitting(true);
    try {
      await fetchWithAuth(`/journey/pull-requests/${prData.id}/revisions`, {
        method: "POST",
        body: JSON.stringify(revisionData)
      });
      // Reload PR to get updated status
      const updatedPr = await fetchWithAuth("/journey/contributions");
      setPrData(updatedPr);
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || "Failed to submit revision");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PageBody className="max-w-4xl">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </PageBody>
    );
  }

  if (prData) {
    const latestReview = reviews.length > 0 ? reviews[0] : null;
    const status = PR_STATUS[prData.status] ?? { label: humanise(String(prData.status)), variant: "secondary" as const };

    return (
      <PageBody className="max-w-5xl">
        <div className="flex flex-col gap-3 border-b pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={status.variant}>{status.label}</Badge>
            <span className="type-code flex items-center gap-1 text-muted-foreground">
              <GitBranch className="size-3.5" />
              {prData.branch}
            </span>
          </div>
          <h1 className="type-h2">{prData.title}</h1>
          <p className="type-body max-w-3xl whitespace-pre-wrap text-muted-foreground">{prData.description}</p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-8 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            {reviews.length > 0 ? (
              <section className="flex flex-col gap-4">
                <h2 className="type-h3">Review history</h2>
                {reviews.map((review, idx) => (
                  <Card key={review.id} className={cn(idx > 0 && "opacity-75")}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-3">
                        <CardTitle>{review.reviewer}</CardTitle>
                        <Badge variant={review.decision === "APPROVED" ? "success" : "alert"}>{humanise(review.decision)}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      <p className="type-body">{review.summary}</p>
                      {review.comments && review.comments.length > 0 && (
                        <ul className="flex flex-col gap-2 border-t pt-3">
                          {review.comments.map((c) => (
                            <li key={c.id} className="type-small rounded-lg bg-surface p-3">
                              {c.content}
                            </li>
                          ))}
                        </ul>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </section>
            ) : (
              <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed p-10 text-center">
                <p className="type-body text-muted-foreground">No reviews yet. Request a simulated review to get feedback on this pull request.</p>
                <Button onClick={handleSimulateReview} disabled={submitting}>
                  {submitting && <Spinner data-icon="inline-start" />}
                  {submitting ? "Requesting" : "Request simulated review"}
                </Button>
              </div>
            )}

            {prData.status === "CHANGES_REQUESTED" && (
              <Card className="border-l-2 border-l-primary">
                <CardHeader>
                  <CardTitle>Push a revision</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRevision}>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="revision-commit">New commit</FieldLabel>
                        <Input
                          id="revision-commit"
                          required
                          value={revisionData.commitReference}
                          onChange={(e) => setRevisionData({ ...revisionData, commitReference: e.target.value })}
                          placeholder="8a9b2c3"
                          className="font-mono"
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="revision-notes">What changed</FieldLabel>
                        <Textarea
                          id="revision-notes"
                          required
                          rows={3}
                          value={revisionData.notes}
                          onChange={(e) => setRevisionData({ ...revisionData, notes: e.target.value })}
                          placeholder="Addressed the feedback: moved the TTL to config and added a fallback for a Redis outage."
                        />
                      </Field>
                      <Button type="submit" disabled={submitting} className="self-end">
                        {submitting && <Spinner data-icon="inline-start" />}
                        {submitting ? "Pushing" : "Push revision"}
                      </Button>
                    </FieldGroup>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>

          <aside className="flex w-full shrink-0 flex-col gap-4 md:w-64">
            <Card size="sm">
              <CardContent className="flex flex-col gap-1">
                <span className="type-small text-muted-foreground">Current commit</span>
                <span className="type-code flex items-center gap-1">
                  <GitCommitHorizontal className="size-3.5" />
                  {prData.commitReference}
                </span>
              </CardContent>
            </Card>
            {prData.status === "APPROVED" ? (
              <Button onClick={() => router.push("/timeline")}>Finish and view activity</Button>
            ) : prData.status === "IN_REVIEW" && latestReview ? (
              <Button variant="outline" onClick={handleSimulateReview} disabled={submitting}>
                Request another review
              </Button>
            ) : null}
          </aside>
        </div>
      </PageBody>
    );
  }

  // No pull request yet: creation form
  return (
    <PageBody className="max-w-3xl">
      <PageHeader title="Open a pull request" description="Submit your solution and implementation for review." />

      <form onSubmit={handleSubmit}>
        <FieldGroup>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="pr-branch">Branch</FieldLabel>
              <Input
                id="pr-branch"
                required
                value={formData.branch}
                onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                placeholder="feature/idempotency-fix"
                className="font-mono"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="pr-commit">Commit</FieldLabel>
              <Input
                id="pr-commit"
                required
                value={formData.commitReference}
                onChange={(e) => setFormData({ ...formData, commitReference: e.target.value })}
                placeholder="7f8a9b2"
                className="font-mono"
              />
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="pr-title">Title</FieldLabel>
            <Input
              id="pr-title"
              required
              value={formData.pullRequestTitle}
              onChange={(e) => setFormData({ ...formData, pullRequestTitle: e.target.value })}
              placeholder="Add a distributed lock for charge idempotency"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="pr-description">Description</FieldLabel>
            <Textarea
              id="pr-description"
              required
              rows={8}
              value={formData.pullRequestDescription}
              onChange={(e) => setFormData({ ...formData, pullRequestDescription: e.target.value })}
              placeholder="What does this change do, why, and what trade-offs did you make?"
              className="resize-y"
            />
          </Field>

          <Button type="submit" size="lg" disabled={submitting} className="self-end">
            {submitting && <Spinner data-icon="inline-start" />}
            {submitting ? "Submitting" : "Submit pull request"}
          </Button>
        </FieldGroup>
      </form>
    </PageBody>
  );
}
