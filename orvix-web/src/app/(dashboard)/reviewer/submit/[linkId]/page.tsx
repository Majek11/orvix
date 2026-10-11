"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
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

function TextListInput({
  label,
  placeholder,
  values,
  onChange,
}: {
  label: string;
  placeholder: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const raw = values.join("\n");
  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
        {label}
      </label>
      <textarea
        rows={3}
        placeholder={placeholder}
        value={raw}
        onChange={(e) => onChange(e.target.value.split("\n").filter(Boolean))}
        className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-indigo-500 bg-gray-50 resize-none"
      />
      <p className="text-[10px] text-gray-400 mt-1">One item per line</p>
    </div>
  );
}

export default function SubmitReviewPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const linkId = params.linkId as string;
  const assignmentId = searchParams.get("assignmentId") || "";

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
      setError("Overall assessment is required.");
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
    } catch (e: any) {
      setError(e.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-8 pt-10 pb-32">
      {/* Header */}
      <div className="mb-8">
        <button
          onClick={() => router.push("/reviewer")}
          className="text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-black transition-colors flex items-center gap-2 mb-4"
        >
          ← Back to Queue
        </button>

        <div className="flex items-center gap-3 mb-2">
          <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-500">
            Peer Review Active
          </span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
          Engineering Review Form
        </h1>
      </div>

      {/* Context Card */}
      {queueItem && (
        <div className="mb-8 p-5 rounded-xl bg-gray-50 border border-gray-200 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Company</div>
            <div className="font-medium text-gray-800">{queueItem.companyName}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Sprint</div>
            <div className="font-medium text-gray-800">{queueItem.sprintTitle}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Engineer</div>
            <div className="font-medium text-gray-800">{queueItem.engineerName}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Iteration</div>
            <div className="font-medium text-indigo-600">#{queueItem.iterationNumber}</div>
          </div>
          <div className="col-span-2 md:col-span-4">
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1">Task</div>
            <div className="font-semibold text-gray-900">{queueItem.workTitle}</div>
          </div>
          <div className="col-span-2 md:col-span-4">
            <a
              href={queueItem.prUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-indigo-500 hover:text-indigo-700 font-medium text-xs"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              PR #{queueItem.prNumber}: {queueItem.prTitle} ↗
            </a>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-10">
        {/* Overall Assessment */}
        <section>
          <h2 className="text-base font-bold tracking-tight text-gray-900 mb-4 pb-2 border-b border-gray-100">
            Overall Assessment
          </h2>
          <textarea
            rows={5}
            required
            placeholder="Describe your overall impression of this implementation. What is working well? What are the main concerns? Think like an experienced engineer reviewing a colleague's PR..."
            value={overallAssessment}
            onChange={(e) => setOverallAssessment(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-indigo-500 bg-gray-50 resize-none"
          />
        </section>

        {/* Strengths, Concerns, Questions */}
        <section>
          <h2 className="text-base font-bold tracking-tight text-gray-900 mb-4 pb-2 border-b border-gray-100">
            Qualitative Feedback
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TextListInput
              label="Strengths"
              placeholder={"Clean service boundary\nGood use of transactions\nClear method names"}
              values={strengths}
              onChange={setStrengths}
            />
            <TextListInput
              label="Concerns"
              placeholder={"Retry catches all exceptions\nNo timeout configuration\nMissing null checks"}
              values={concerns}
              onChange={setConcerns}
            />
            <TextListInput
              label="Questions"
              placeholder={"Should validation errors be retried?\nWhat happens when the DB is down?\nIs the cache TTL intentional?"}
              values={questions}
              onChange={setQuestions}
            />
            <TextListInput
              label="Suggestions"
              placeholder={"Distinguish transient from permanent errors\nExtract TTL to configuration\nAdd circuit breaker"}
              values={suggestions}
              onChange={setSuggestions}
            />
            <TextListInput
              label="Required Changes"
              placeholder={"Scope retry to PaymentProviderException only\nAdd integration test for timeout scenario"}
              values={requiredChanges}
              onChange={setRequiredChanges}
            />
            <TextListInput
              label="Optional Improvements"
              placeholder={"Consider adding retry metrics\nJavadoc on public API methods"}
              values={optionalImprovements}
              onChange={setOptionalImprovements}
            />
          </div>
        </section>

        {/* Dimensions */}
        <section>
          <h2 className="text-base font-bold tracking-tight text-gray-900 mb-1 pb-2 border-b border-gray-100">
            Engineering Dimensions
          </h2>
          <p className="text-xs text-gray-500 mb-4">Evaluate each dimension. Leave at "Not Evaluated" if not applicable.</p>
          <div className="space-y-3">
            {ALL_DIMENSIONS.map((dim) => (
              <div
                key={dim.key}
                className="p-4 rounded-lg border border-gray-200 bg-white grid grid-cols-1 md:grid-cols-3 gap-4 items-start"
              >
                <div>
                  <div className="font-semibold text-sm text-gray-900">{dim.label}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{dim.description}</div>
                </div>
                <div>
                  <select
                    value={dimensions[dim.key].status}
                    onChange={(e) =>
                      setDimensions((prev) => ({
                        ...prev,
                        [dim.key]: { ...prev[dim.key], status: e.target.value as DimensionStatus },
                      }))
                    }
                    className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-gray-50"
                  >
                    {DIMENSION_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    value={dimensions[dim.key].notes}
                    onChange={(e) =>
                      setDimensions((prev) => ({
                        ...prev,
                        [dim.key]: { ...prev[dim.key], notes: e.target.value },
                      }))
                    }
                    className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-gray-50"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* File Comments */}
        <section>
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
            <div>
              <h2 className="text-base font-bold tracking-tight text-gray-900">File Comments</h2>
              <p className="text-xs text-gray-500 mt-0.5">Attach concerns to specific files or code locations.</p>
            </div>
            <button
              type="button"
              onClick={addFileComment}
              className="text-xs font-bold uppercase tracking-widest text-indigo-600 hover:text-indigo-800 transition-colors border border-indigo-200 px-3 py-1.5 rounded-md"
            >
              + Add Comment
            </button>
          </div>

          {fileComments.length === 0 && (
            <div className="text-center py-8 text-gray-400 border border-dashed border-gray-200 rounded-lg text-sm">
              No file comments yet. Click "Add Comment" to attach concerns to specific code locations.
            </div>
          )}

          <div className="space-y-4">
            {fileComments.map((comment, idx) => (
              <div key={idx} className="p-4 rounded-lg border border-gray-200 bg-gray-50 relative">
                <button
                  type="button"
                  onClick={() => removeFileComment(idx)}
                  className="absolute top-3 right-3 text-gray-300 hover:text-red-400 text-lg leading-none"
                >
                  ×
                </button>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="File: e.g. PaymentService.java"
                    value={comment.filePath}
                    onChange={(e) => updateFileComment(idx, "filePath", e.target.value)}
                    className="border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-white font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Line range: e.g. 40-48"
                    value={comment.lineRange}
                    onChange={(e) => updateFileComment(idx, "lineRange", e.target.value)}
                    className="border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-white font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Concern: What's the issue?"
                    value={comment.concern}
                    onChange={(e) => updateFileComment(idx, "concern", e.target.value)}
                    className="border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Question: What to think about?"
                    value={comment.question}
                    onChange={(e) => updateFileComment(idx, "question", e.target.value)}
                    className="border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Suggestion: What to do instead?"
                    value={comment.suggestion}
                    onChange={(e) => updateFileComment(idx, "suggestion", e.target.value)}
                    className="col-span-1 md:col-span-2 border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 bg-white"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Decision & Submit */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-bold tracking-tight text-gray-900 mb-4">Final Decision</h2>
          <div className="grid grid-cols-3 gap-3 mb-6">
            {(
              [
                { value: "APPROVED", label: "✓ Approved", cls: "border-emerald-300 bg-emerald-50 text-emerald-700" },
                { value: "CHANGES_REQUESTED", label: "↺ Changes Requested", cls: "border-amber-300 bg-amber-50 text-amber-700" },
                { value: "COMMENT", label: "● Comment Only", cls: "border-gray-300 bg-gray-50 text-gray-700" },
              ] as { value: ReviewDecision; label: string; cls: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDecision(opt.value)}
                className={`py-3 rounded-lg border-2 text-xs font-bold uppercase tracking-widest transition-all ${
                  decision === opt.value
                    ? opt.cls + " ring-2 ring-offset-1 ring-current"
                    : "border-gray-200 text-gray-400 hover:border-gray-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting || !overallAssessment.trim()}
            className="w-full py-4 rounded-lg bg-black text-white text-sm font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Submitting Review..." : "Submit Engineering Review"}
          </button>
        </section>
      </form>
    </div>
  );
}
