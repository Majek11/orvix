"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, ExternalLink, Info } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { DiffView } from "@/components/review/DiffView";
import { PeerReviewCard } from "@/components/review/PeerReviewPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  getPeerSubmission,
  submitPeerReview,
  type PeerFileComment,
  type PeerReview,
  type PeerSubmission,
} from "@/lib/peerReviewApi";

export default function PeerReviewPage() {
  const { linkId } = useParams<{ linkId: string }>();
  const [data, setData] = useState<PeerSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<PeerReview | null>(null);

  const [summary, setSummary] = useState("");
  const [strengths, setStrengths] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const [questions, setQuestions] = useState("");
  const [comments, setComments] = useState<PeerFileComment[]>([]);

  useEffect(() => {
    getPeerSubmission(linkId)
      .then(setData)
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [linkId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      setSent(await submitPeerReview(linkId, { summary, strengths, suggestions, questions, fileComments: comments }));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const back = (
    <Link href="/peer-reviews" className={buttonVariants({ variant: "ghost" })}>
      <ArrowLeft data-icon="inline-start" />
      Peer reviews
    </Link>
  );

  if (loading) {
    return (
      <PageBody>
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </PageBody>
    );
  }

  if (!data) {
    return (
      <PageBody>
        <PageHeader title="Peer review" actions={back} />
        <Alert>
          <Info />
          <AlertTitle>This pull request isn&apos;t open for peer review</AlertTitle>
          <AlertDescription>{loadError ?? "It may have been approved, or the author stopped peer review."}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  const done = sent ?? data.myReview;

  return (
    <PageBody>
      <PageHeader
        title={data.ticketTitle}
        description={`${data.authorName}'s pull request${data.companyName ? ` at ${data.companyName}` : ""}${data.round > 1 ? `, round ${data.round}` : ""}.`}
        actions={back}
      />

      {done && (
        <Alert className="border-success/30 bg-success-soft">
          <CheckCircle2 className="text-success-foreground" />
          <AlertTitle className="text-success-foreground">Review sent</AlertTitle>
          <AlertDescription>
            {data.authorName} will get an email. When they rate your review, it shows on your Peer reviews page.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="type-h3">
                PR #{data.prNumber}: {data.prTitle}
              </h2>
              <a href={data.prUrl} target="_blank" rel="noreferrer" className="type-small flex items-center gap-1.5 font-medium text-link hover:underline">
                <ExternalLink className="size-3.5" />
                GitHub
              </a>
            </div>
            {data.prDescription && <p className="type-small whitespace-pre-wrap text-muted-foreground">{data.prDescription}</p>}
            {data.diff.note && (
              <Alert>
                <Info />
                <AlertDescription>{data.diff.note}</AlertDescription>
              </Alert>
            )}
            {data.diff.available && data.diff.files.length === 0 && (
              <p className="type-small text-muted-foreground">This pull request has no changed files.</p>
            )}
            <DiffView
              files={data.diff.files}
              comments={done ? done.fileComments : comments}
              onAdd={done ? undefined : (path, line, comment) => setComments((c) => [...c, { path, line, comment }])}
              onRemove={done ? undefined : (index) => setComments((c) => c.filter((_, i) => i !== index))}
            />
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card size="sm">
            <CardHeader>
              <CardTitle>The ticket</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data.ticketDescription && <p className="type-small line-clamp-6 text-muted-foreground">{data.ticketDescription}</p>}
              {data.acceptanceCriteria.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="type-label">Acceptance criteria</span>
                  <ul className="flex flex-col gap-1.5">
                    {data.acceptanceCriteria.map((c, i) => (
                      <li key={i} className="type-small flex gap-2">
                        <span className="text-muted-foreground">{i + 1}.</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
          <p className="type-small text-muted-foreground">
            Peer reviews are advice. They don&apos;t approve or block the work; an Orvix reviewer does that. Be specific and kind, and explain why.
          </p>
        </aside>
      </div>

      {done ? (
        <section className="flex flex-col gap-3">
          <h2 className="type-h3">Your review</h2>
          <PeerReviewCard review={done} />
        </section>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Your review</CardTitle>
            <CardDescription>
              {comments.length > 0
                ? `${comments.length} line ${comments.length === 1 ? "comment" : "comments"} will be sent with it.`
                : "Click a line number in the diff to comment on that line."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit}>
              <FieldGroup>
                {error && (
                  <Alert variant="destructive">
                    <AlertCircle />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <Field>
                  <FieldLabel htmlFor="pr-summary">Overall take</FieldLabel>
                  <Textarea
                    id="pr-summary"
                    required
                    rows={4}
                    maxLength={4000}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Does it meet the acceptance criteria? What's the one thing you'd look at first?"
                  />
                </Field>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="pr-strengths">What works well</FieldLabel>
                    <Textarea id="pr-strengths" rows={4} maxLength={4000} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="pr-suggestions">What you&apos;d change</FieldLabel>
                    <Textarea id="pr-suggestions" rows={4} maxLength={4000} value={suggestions} onChange={(e) => setSuggestions(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="pr-questions">Questions</FieldLabel>
                    <Textarea id="pr-questions" rows={4} maxLength={4000} value={questions} onChange={(e) => setQuestions(e.target.value)} />
                  </Field>
                </div>
                <FieldDescription>Only {data.authorName} and Orvix reviewers see your review. They see your first name and initial.</FieldDescription>
                <Button type="submit" disabled={submitting || !summary.trim()} className="self-end">
                  {submitting && <Spinner data-icon="inline-start" />}
                  {submitting ? "Sending" : "Send review"}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      )}
    </PageBody>
  );
}
