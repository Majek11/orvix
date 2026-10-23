"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, ExternalLink, MessageSquare, Plus, RotateCcw, X } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { PeerReviewPanel } from "@/components/review/PeerReviewPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  submitReview,
  getReviewQueue,
  ALL_DIMENSIONS,
  DIMENSION_STATUS_OPTIONS,
  type ReviewQueueItem,
  type CreateReviewRequest,
  type ReviewDecision,
  type DimensionStatus,
  type ReviewDimension,
} from "@/lib/reviewApi";

interface DimensionState {
  status: DimensionStatus;
  notes: string;
}

interface FileComment {
  filePath: string;
  lineRange: string;
  concern: string;
  question: string;
  suggestion: string;
}

/** Native select styled like the Input component (no Select primitive is installed). */
const selectCls =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 dark:bg-input/30";

function TextListInput({
  id,
  label,
  placeholder,
  values,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const raw = values.join("\n");
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        rows={3}
        placeholder={placeholder}
        value={raw}
        onChange={(e) => onChange(e.target.value.split("\n").filter(Boolean))}
      />
      <FieldDescription>One item per line</FieldDescription>
    </Field>
  );
}

const DECISION_OPTIONS: { value: ReviewDecision; label: string; icon: typeof Check }[] = [
  { value: "APPROVED", label: "Approve", icon: Check },
  { value: "CHANGES_REQUESTED", label: "Request changes", icon: RotateCcw },
  { value: "COMMENT", label: "Comment only", icon: MessageSquare },
];

export default function SubmitReviewPage() {
  const router = useRouter();
  const params = useParams();
  const linkId = params.linkId as string;

  const [queueItem, setQueueItem] = useState<ReviewQueueItem | null>(null);
  const [loadingContext, setLoadingContext] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [overallAssessment, setOverallAssessment] = useState("");
  const [strengths, setStrengths] = useState<string[]>([]);
  const [concerns, setConcerns] = useState<string[]>([]);
  const [questions, setQuestions] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [requiredChanges, setRequiredChanges] = useState<string[]>([]);
  const [optionalImprovements, setOptionalImprovements] = useState<string[]>([]);
  const [decision, setDecision] = useState<ReviewDecision>("CHANGES_REQUESTED");
  const [dimensions, setDimensions] = useState<Record<ReviewDimension, DimensionState>>(() =>
    Object.fromEntries(
      ALL_DIMENSIONS.map((d) => [d.key, { status: "NOT_EVALUATED" as DimensionStatus, notes: "" }])
    ) as Record<ReviewDimension, DimensionState>
  );
  const [fileComments, setFileComments] = useState<FileComment[]>([]);

  useEffect(() => {
    getReviewQueue()
      .then((q) => {
        const found = q.find((i) => i.linkId === linkId);
        setQueueItem(found || null);
      })
      .catch(() => {})
      .finally(() => setLoadingContext(false));
  }, [linkId]);

  const addFileComment = () =>
    setFileComments((prev) => [
      ...prev,
      { filePath: "", lineRange: "", concern: "", question: "", suggestion: "" },
    ]);

  const updateFileComment = (idx: number, field: keyof FileComment, value: string) =>
    setFileComments((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c))
    );

  const removeFileComment = (idx: number) =>
    setFileComments((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overallAssessment.trim()) {
      setError("Write an overall assessment before submitting.");
      return;
    }
    setSubmitting(true);
    setError(null);

    const request: CreateReviewRequest = {
      overallAssessment,
      strengths,
      concerns,
      questions,
      suggestions,
      requiredChanges,
      optionalImprovements,
      decision,
      dimensions: ALL_DIMENSIONS.map((d) => ({
        dimension: d.key,
        status: dimensions[d.key].status,
        notes: dimensions[d.key].notes,
      })).filter((d) => d.status !== "NOT_EVALUATED"),
      fileComments: fileComments.filter((c) => c.filePath.trim()),
    };

    try {
      await submitReview(linkId, request);
      router.push("/reviewer?submitted=1");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSubmitting(false);
    }
  };

  return (
    <PageBody>
      <PageHeader
        title={queueItem?.workAssignmentTitle ?? "Engineering review"}
        description="Review the pull request like an experienced colleague: what works, what concerns you and what must change before it ships."
        actions={
          <Button variant="ghost" onClick={() => router.push("/reviewer")}>
            <ArrowLeft data-icon="inline-start" />
            Review queue
          </Button>
        }
      />

      {loadingContext ? (
        <Skeleton className="h-28 w-full rounded-xl" />
      ) : (
        queueItem && (
          <Card size="sm">
            <CardContent className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { label: "Company", value: queueItem.companyName },
                { label: "Sprint", value: queueItem.sprintName },
                { label: "Engineer", value: queueItem.engineerName },
                { label: "Iteration", value: String(queueItem.iterationNumber) },
              ].map((f) => (
                <div key={f.label} className="flex min-w-0 flex-col gap-0.5">
                  <span className="type-small text-muted-foreground">{f.label}</span>
                  <span className="type-small truncate font-medium text-foreground">{f.value}</span>
                </div>
              ))}
              <a
                href={queueItem.prHtmlUrl}
                target="_blank"
                rel="noreferrer"
                className="type-small col-span-2 flex min-w-0 items-center gap-1.5 font-medium text-link hover:underline md:col-span-4"
              >
                <ExternalLink className="size-3.5 shrink-0" />
                <span className="truncate">
                  PR #{queueItem.prNumber}: {queueItem.prTitle}
                </span>
              </a>
            </CardContent>
          </Card>
        )
      )}

      {queueItem && <PeerReviewPanel assignmentId={queueItem.assignmentId} readOnly />}

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Review not submitted</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Overall assessment</CardTitle>
            <CardDescription>Required. Your overall impression of this implementation.</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              aria-label="Overall assessment"
              rows={5}
              required
              placeholder="What is working well? What are the main concerns? Think like an experienced engineer reviewing a colleague's pull request."
              value={overallAssessment}
              onChange={(e) => setOverallAssessment(e.target.value)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Detailed feedback</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <TextListInput id="rv-strengths" label="Strengths" placeholder={"Clean service boundary\nGood use of transactions\nClear method names"} values={strengths} onChange={setStrengths} />
            <TextListInput id="rv-concerns" label="Concerns" placeholder={"Retry catches all exceptions\nNo timeout configuration\nMissing null checks"} values={concerns} onChange={setConcerns} />
            <TextListInput id="rv-questions" label="Questions" placeholder={"Should validation errors be retried?\nWhat happens when the DB is down?\nIs the cache TTL intentional?"} values={questions} onChange={setQuestions} />
            <TextListInput id="rv-suggestions" label="Suggestions" placeholder={"Distinguish transient from permanent errors\nExtract TTL to configuration\nAdd circuit breaker"} values={suggestions} onChange={setSuggestions} />
            <TextListInput id="rv-required" label="Required changes" placeholder={"Scope retry to PaymentProviderException only\nAdd integration test for timeout scenario"} values={requiredChanges} onChange={setRequiredChanges} />
            <TextListInput id="rv-optional" label="Optional improvements" placeholder={"Consider adding retry metrics\nJavadoc on public API methods"} values={optionalImprovements} onChange={setOptionalImprovements} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Engineering dimensions</CardTitle>
            <CardDescription>Evaluate each dimension. Leave it as not evaluated if it doesn&apos;t apply.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {ALL_DIMENSIONS.map((dim) => (
              <div key={dim.key} className="grid grid-cols-1 items-start gap-3 rounded-lg border p-4 md:grid-cols-3">
                <div className="flex flex-col gap-0.5">
                  <span className="type-label text-foreground">{dim.label}</span>
                  <span className="type-small text-muted-foreground">{dim.description}</span>
                </div>
                <select
                  aria-label={`${dim.label} status`}
                  value={dimensions[dim.key].status}
                  onChange={(e) =>
                    setDimensions((prev) => ({
                      ...prev,
                      [dim.key]: { ...prev[dim.key], status: e.target.value as DimensionStatus },
                    }))
                  }
                  className={selectCls}
                >
                  {DIMENSION_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label={`${dim.label} notes`}
                  placeholder="Notes (optional)"
                  value={dimensions[dim.key].notes}
                  onChange={(e) =>
                    setDimensions((prev) => ({
                      ...prev,
                      [dim.key]: { ...prev[dim.key], notes: e.target.value },
                    }))
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>File comments</CardTitle>
            <CardDescription>Attach concerns to specific files or code locations.</CardDescription>
            <CardAction>
              <Button type="button" variant="outline" size="sm" onClick={addFileComment}>
                <Plus data-icon="inline-start" />
                Add comment
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {fileComments.length === 0 && (
              <p className="type-small rounded-lg border border-dashed p-6 text-center text-muted-foreground">
                No file comments yet. Add one to point at a specific file and line range.
              </p>
            )}
            {fileComments.map((comment, idx) => (
              <div key={idx} className="flex flex-col gap-3 rounded-lg border bg-muted p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-label text-foreground">Comment {idx + 1}</span>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeFileComment(idx)} aria-label={`Remove comment ${idx + 1}`}>
                    <X />
                  </Button>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Input aria-label="File path" className="font-mono" placeholder="File, e.g. PaymentService.java" value={comment.filePath} onChange={(e) => updateFileComment(idx, "filePath", e.target.value)} />
                  <Input aria-label="Line range" className="font-mono" placeholder="Line range, e.g. 40-48" value={comment.lineRange} onChange={(e) => updateFileComment(idx, "lineRange", e.target.value)} />
                  <Input aria-label="Concern" placeholder="Concern: what is the issue?" value={comment.concern} onChange={(e) => updateFileComment(idx, "concern", e.target.value)} />
                  <Input aria-label="Question" placeholder="Question: what should they think about?" value={comment.question} onChange={(e) => updateFileComment(idx, "question", e.target.value)} />
                  <Input aria-label="Suggestion" className="md:col-span-2" placeholder="Suggestion: what to do instead?" value={comment.suggestion} onChange={(e) => updateFileComment(idx, "suggestion", e.target.value)} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Decision</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Review decision">
              {DECISION_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = decision === opt.value;
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    variant={selected ? "default" : "outline"}
                    className="h-11"
                    onClick={() => setDecision(opt.value)}
                  >
                    <Icon data-icon="inline-start" />
                    {opt.label}
                  </Button>
                );
              })}
            </div>
            <Button type="submit" size="lg" disabled={submitting || !overallAssessment.trim()}>
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting ? "Submitting review" : "Submit review"}
            </Button>
          </CardContent>
        </Card>
      </form>
    </PageBody>
  );
}
