"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getReviewHistory, resubmitWork, type EngineeringReviewDTO } from "@/lib/reviewApi";
import { getWorkState } from "@/lib/api";

interface Props {
  assignmentId: string;
}

const DIMENSION_LABELS: Record<string, string> = {
  CORRECTNESS: "Correctness",
  ARCHITECTURE: "Architecture",
  API_DESIGN: "API Design",
  ERROR_HANDLING: "Error Handling",
  SECURITY: "Security",
  TESTING: "Testing",
  PERFORMANCE: "Performance",
  MAINTAINABILITY: "Maintainability",
  ENGINEERING_DECISIONS: "Engineering Decisions",
  EDGE_CASES: "Edge Cases",
};

function DecisionBadge({ decision }: { decision: string }) {
  const cfg: Record<string, string> = {
    APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    CHANGES_REQUESTED: "bg-amber-50 text-amber-700 border-amber-200",
    COMMENT: "bg-gray-50 text-gray-700 border-gray-200",
  };
  return (
    <span className={`px-3 py-1 rounded border text-xs font-bold uppercase tracking-widest ${cfg[decision] || cfg.COMMENT}`}>
      {decision === "CHANGES_REQUESTED" ? "Changes Requested" : decision === "APPROVED" ? "✓ Approved" : "Comment"}
    </span>
  );
}

function DimensionStatusDot({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    SATISFIED: "bg-emerald-400",
    NEEDS_IMPROVEMENT: "bg-amber-400",
    CRITICAL: "bg-red-400",
    NOT_EVALUATED: "bg-gray-300",
  };
  return <span className={`w-2 h-2 rounded-full inline-block ${cfg[status] || "bg-gray-300"}`} />;
}

function FeedbackList({ label, items, accent }: { label: string; items: string[]; accent?: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <h4 className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${accent || "text-gray-500"}`}>
        {label}
      </h4>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
            <span className="mt-1 shrink-0 text-gray-400">—</span>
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
    <div className={`rounded-xl border ${isLatest ? "border-gray-200 bg-white shadow-sm" : "border-gray-100 bg-gray-50"}`}>
      {/* Review Header */}
      <div
        className="flex items-center justify-between p-5 cursor-pointer"
        onClick={() => setExpanded((e) => !e)}
      >
        <div className="flex items-center gap-4">
          <div className="text-sm font-semibold text-gray-400">
            Review #{review.iterationNumber}
          </div>
          <DecisionBadge decision={review.decision} />
          {isLatest && (
            <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">Latest</span>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span>by {review.reviewerName}</span>
          <span>{new Date(review.createdAt).toLocaleDateString()}</span>
          <span className="text-gray-300">{expanded ? "▲" : "▼"}</span>
        </div>
      </div>

      {expanded && (
        <div className="px-5 pb-6 space-y-6 border-t border-gray-100">
          {/* Overall Assessment */}
          <div className="pt-5">
            <h4 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">
              Overall Assessment
            </h4>
            <p className="text-sm text-gray-800 leading-relaxed">{review.overallAssessment}</p>
          </div>

          {/* Strengths / Concerns / Questions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FeedbackList label="Strengths" items={review.strengths} accent="text-emerald-600" />
            <FeedbackList label="Concerns" items={review.concerns} accent="text-amber-600" />
            <FeedbackList label="Questions" items={review.questions} accent="text-indigo-600" />
            <FeedbackList label="Suggestions" items={review.suggestions} />
          </div>

          {/* Required Changes */}
          {review.requiredChanges && review.requiredChanges.length > 0 && (
            <div className="p-4 rounded-lg border border-red-100 bg-red-50">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-red-500 mb-2">
                Required Changes
              </h4>
              <ul className="space-y-1.5">
                {review.requiredChanges.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-red-800">
                    <span className="mt-1 shrink-0 text-red-400">✗</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Optional Improvements */}
          <FeedbackList
            label="Optional Improvements"
            items={review.optionalImprovements}
            accent="text-gray-400"
          />

          {/* Dimensions */}
          {review.dimensions && review.dimensions.length > 0 && (
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                Engineering Dimensions
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {review.dimensions.map((dim) => (
                  <div
                    key={dim.dimension}
                    className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 border border-gray-100"
                  >
                    <div className="mt-1">
                      <DimensionStatusDot status={dim.status} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-gray-800">
                        {DIMENSION_LABELS[dim.dimension] || dim.dimension}
                      </div>
                      {dim.notes && (
                        <div className="text-xs text-gray-500 mt-0.5">{dim.notes}</div>
                      )}
                    </div>
                    <div className="ml-auto text-[10px] font-bold uppercase tracking-wider text-gray-400 shrink-0">
                      {dim.status.replace(/_/g, " ")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* File Comments */}
          {review.fileComments && review.fileComments.length > 0 && (
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                Code Comments
              </h4>
              <div className="space-y-3">
                {review.fileComments.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-lg border border-gray-200 bg-white text-sm"
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-mono text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                        {c.filePath}
                      </span>
                      {c.lineRange && (
                        <span className="font-mono text-xs text-gray-400">Lines {c.lineRange}</span>
                      )}
                    </div>
                    {c.concern && (
                      <p className="text-amber-700 mb-1">
                        <span className="font-semibold">Concern:</span> {c.concern}
                      </p>
                    )}
                    {c.question && (
                      <p className="text-indigo-700 mb-1">
                        <span className="font-semibold">Question:</span> {c.question}
                      </p>
                    )}
                    {c.suggestion && (
                      <p className="text-gray-600">
                        <span className="font-semibold">Suggestion:</span> {c.suggestion}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function EngineerReviewPanel({ assignmentId }: Props) {
  const router = useRouter();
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
      setSuccess("Your work has been marked as updated. It will re-enter the review queue.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setResubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse py-8 text-center">
        Loading review feedback...
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="text-4xl mb-3">⏳</div>
        <p className="text-gray-500 font-medium">Your PR is in the review queue.</p>
        <p className="text-sm text-gray-400 mt-1">
          A senior engineer will review your work and provide structured feedback.
        </p>
      </div>
    );
  }

  const latestReview = reviews[reviews.length - 1];
  const changesRequested = workState === "CHANGES_REQUESTED" || latestReview.decision === "CHANGES_REQUESTED";
  const isApproved = workState === "APPROVED" || latestReview.decision === "APPROVED";
  const hasResubmitted = workState === "UPDATED";

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      {isApproved && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
          <span className="text-2xl">🎉</span>
          <div>
            <p className="font-semibold text-emerald-800">Work Approved!</p>
            <p className="text-sm text-emerald-600">Your implementation has been approved. Check your timeline.</p>
          </div>
        </div>
      )}

      {changesRequested && !hasResubmitted && !isApproved && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
          <p className="font-semibold text-amber-800 mb-1">Changes Requested</p>
          <p className="text-sm text-amber-700 mb-4">
            Review the feedback below, update your implementation in GitHub, then resubmit.
          </p>
          <button
            onClick={handleResubmit}
            disabled={resubmitting}
            className="bg-amber-600 text-white px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-amber-700 transition-colors disabled:opacity-60"
          >
            {resubmitting ? "Marking as Updated..." : "Mark PR as Updated →"}
          </button>
        </div>
      )}

      {hasResubmitted && !isApproved && (
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200">
          <p className="font-semibold text-indigo-800">Updated — Back in Review Queue</p>
          <p className="text-sm text-indigo-600">Your work has been marked as updated and is awaiting re-review.</p>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>
      )}
      {success && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{success}</div>
      )}

      {/* Review History */}
      <div>
        <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-4">
          Review History ({reviews.length} iteration{reviews.length !== 1 ? "s" : ""})
        </h3>
        <div className="space-y-4">
          {[...reviews].reverse().map((review, idx) => (
            <ReviewCard
              key={review.id}
              review={review}
              isLatest={idx === 0}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
