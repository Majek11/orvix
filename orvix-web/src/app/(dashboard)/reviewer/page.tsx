"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  getReviewQueue,
  claimReview,
  type ReviewQueueItem,
} from "@/lib/reviewApi";

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return "Just submitted";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function StateBadge({ state }: { state: string }) {
  const cfg: Record<string, string> = {
    PR_SUBMITTED: "bg-indigo-500/10 text-indigo-400 border-indigo-500/30",
    UNDER_REVIEW: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    UPDATED: "bg-sky-500/10 text-sky-400 border-sky-500/30",
    CHANGES_REQUESTED: "bg-red-500/10 text-red-400 border-red-500/30",
    APPROVED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  };
  const cls = cfg[state] || "bg-slate-500/10 text-slate-400 border-slate-500/30";
  return (
    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-widest ${cls}`}>
      {state.replace(/_/g, " ")}
    </span>
  );
}

export default function ReviewQueuePage() {
  const router = useRouter();
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    getReviewQueue()
      .then(setQueue)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleClaim = async (item: ReviewQueueItem) => {
    setClaiming(item.linkId);
    try {
      await claimReview(item.linkId);
      router.push(`/reviewer/submit/${item.linkId}?assignmentId=${item.assignmentId}`);
    } catch (e: any) {
      setError(e.message);
      setClaiming(null);
    }
  };

  const handleReview = (item: ReviewQueueItem) => {
    router.push(`/reviewer/submit/${item.linkId}?assignmentId=${item.assignmentId}`);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-bold text-slate-400 uppercase tracking-widest animate-pulse">
          Loading review queue...
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-8 pt-12 pb-24">
      {/* Header */}
      <div className="mb-10 border-b border-gray-200 dark:border-gray-800 pb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
              Peer Engineering Reviews
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-1">
              Review Queue
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              Review submitted engineering solutions and provide Socratic, high-impact feedback.
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-extrabold font-mono text-[#266DF0]">{queue.length}</div>
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-gray-400">Awaiting Review</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* Queue */}
      {queue.length === 0 ? (
        <div className="text-center py-24 text-gray-400">
          <div className="text-5xl mb-4">✓</div>
          <p className="font-medium text-gray-600">Queue is clear.</p>
          <p className="text-sm mt-1">No engineering submissions are awaiting review.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {queue.map((item) => (
            <div
              key={item.linkId}
              className="bg-white border border-gray-200 rounded-xl p-6 hover:border-indigo-300 hover:shadow-sm transition-all"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                {/* Main Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-3 flex-wrap">
                    <StateBadge state={item.workState} />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                      Iteration #{item.iterationNumber}
                    </span>
                    <span className="text-[10px] text-gray-400">{formatTimeAgo(item.submittedAt)}</span>
                  </div>

                  <h2 className="text-lg font-semibold tracking-tight text-gray-900 mb-1 truncate">
                    {item.workTitle}
                  </h2>

                  {/* Context breadcrumb */}
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-gray-400 font-medium mb-4">
                    <span className="text-gray-700">{item.companyName}</span>
                    <span>·</span>
                    <span>{item.productName}</span>
                    <span>·</span>
                    <span>{item.sprintTitle}</span>
                    <span>·</span>
                    <span className="text-indigo-500">{item.categoryName}</span>
                    <span>·</span>
                    <span>{item.difficulty}</span>
                  </div>

                  {/* PR & Repo Row */}
                  <div className="flex flex-wrap gap-4 text-xs">
                    <div className="flex items-center gap-1.5 text-gray-500">
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 16 16">
                        <path d="M5 3.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0zM5 9.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0zM11.75 3.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0zm0 6.5a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0z"/>
                        <path fillRule="evenodd" d="M4.25 4.75v1.5a.75.75 0 0 0 .75.75h6a.75.75 0 0 0 .75-.75v-1.5a2.25 2.25 0 1 1 1.5 0v1.5A2.25 2.25 0 0 1 11 8.75H8.75v2.5a2.25 2.25 0 1 1-1.5 0v-2.5H5A2.25 2.25 0 0 1 2.75 6.25v-1.5a2.25 2.25 0 1 1 1.5 0z"/>
                      </svg>
                      <span className="font-mono">{item.repoFullName}</span>
                    </div>
                    <a
                      href={item.prUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-indigo-500 hover:text-indigo-700 font-medium"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      <span>PR #{item.prNumber}: {item.prTitle}</span>
                    </a>
                  </div>
                </div>

                {/* Engineer & Action */}
                <div className="flex flex-col items-end gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-widest text-gray-400 font-bold mb-0.5">Engineer</div>
                    <div className="text-sm font-medium text-gray-700">{item.engineerName}</div>
                    <div className="text-xs text-gray-400">{item.teamName}</div>
                  </div>

                  {item.workState === "UNDER_REVIEW" ? (
                    <button
                      onClick={() => handleReview(item)}
                      className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-indigo-700 transition-colors"
                    >
                      Continue Review →
                    </button>
                  ) : (
                    <button
                      onClick={() => handleClaim(item)}
                      disabled={claiming === item.linkId}
                      className="bg-black text-white px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-60"
                    >
                      {claiming === item.linkId ? "Claiming..." : "Claim & Review →"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
