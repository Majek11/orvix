"use client";

import { useState } from "react";
import { MeetContextResponse } from "@/lib/meetApi";

interface EngineeringPanelProps {
  contextData: MeetContextResponse | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}

type ActiveView = "SUMMARY" | "CHALLENGE" | "SUBMISSION" | "REVIEWS";

export default function EngineeringPanel({
  contextData,
  loading,
  error,
  onClose,
}: EngineeringPanelProps) {
  const [activeView, setActiveView] = useState<ActiveView>("SUMMARY");

  if (loading) {
    return (
      <aside className="w-96 border-l border-gray-800 bg-gray-900/95 backdrop-blur-md p-6 flex flex-col z-30 font-mono text-xs text-white">
        <div className="flex items-center justify-between border-b border-gray-800 pb-4">
          <h3 className="font-bold uppercase tracking-wider text-indigo-400">⚡ Engineering Context</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">✕ CLOSE</button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center space-y-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-[11px] text-gray-400 animate-pulse">Loading engineering context…</p>
        </div>
      </aside>
    );
  }

  if (error || !contextData) {
    return (
      <aside className="w-96 border-l border-gray-800 bg-gray-900/95 backdrop-blur-md p-6 flex flex-col z-30 font-mono text-xs text-white">
        <div className="flex items-center justify-between border-b border-gray-800 pb-4">
          <h3 className="font-bold uppercase tracking-wider text-indigo-400">⚡ Engineering Context</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">✕ CLOSE</button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center space-y-3">
          <span className="text-amber-400 text-2xl">⚠️</span>
          <p className="text-gray-400">{error || "Engineering context unavailable."}</p>
        </div>
      </aside>
    );
  }

  const { company, track, sprint, experience, submission, reviews, sessionContext } = contextData;

  return (
    <aside className="w-96 border-l border-gray-800 bg-gray-900/95 backdrop-blur-md p-6 flex flex-col z-30 font-mono text-xs text-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-800 pb-4">
        <h3 className="font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
          <span>⚡ Context</span>
          {company && <span className="text-[10px] text-gray-400 font-normal">({company.name})</span>}
        </h3>
        <button onClick={onClose} className="text-gray-400 hover:text-white" aria-label="Close context panel">
          ✕ CLOSE
        </button>
      </div>

      {/* Sub-nav tabs */}
      <div className="flex items-center gap-1 border-b border-gray-800 py-2.5 text-[11px]">
        <button
          onClick={() => setActiveView("SUMMARY")}
          className={`px-2.5 py-1 rounded-lg transition ${
            activeView === "SUMMARY" ? "bg-indigo-600 font-bold text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          Summary
        </button>
        <button
          onClick={() => setActiveView("CHALLENGE")}
          className={`px-2.5 py-1 rounded-lg transition ${
            activeView === "CHALLENGE" ? "bg-indigo-600 font-bold text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          Challenge
        </button>
        <button
          onClick={() => setActiveView("SUBMISSION")}
          className={`px-2.5 py-1 rounded-lg transition ${
            activeView === "SUBMISSION" ? "bg-indigo-600 font-bold text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          Submission
        </button>
        <button
          onClick={() => setActiveView("REVIEWS")}
          className={`px-2.5 py-1 rounded-lg transition ${
            activeView === "REVIEWS" ? "bg-indigo-600 font-bold text-white" : "text-gray-400 hover:text-white"
          }`}
        >
          Reviews ({reviews.length})
        </button>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
        {activeView === "SUMMARY" && (
          <div className="space-y-4">
            {/* What the engineer asked to discuss (from the booking) */}
            {sessionContext && (
              <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
                <span className="text-indigo-400 font-bold uppercase tracking-wider text-[10px]">Engineer&apos;s note</span>
                <p className="text-[11px] text-gray-300 leading-relaxed whitespace-pre-wrap">{sessionContext}</p>
              </div>
            )}

            {/* Company */}
            {company && (
              <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-indigo-400 font-bold uppercase tracking-wider text-[10px]">Company</span>
                  {company.industry && <span className="text-gray-400 text-[10px]">{company.industry}</span>}
                </div>
                <p className="text-sm font-black text-white">{company.name}</p>
                {company.architectureSummary && (
                  <p className="text-[11px] text-gray-400 leading-relaxed">{company.architectureSummary}</p>
                )}
              </div>
            )}

            {/* Track & Sprint */}
            {(track || sprint) && (
              <div className="grid grid-cols-2 gap-3 text-[11px]">
                {track && (
                  <div className="p-3 rounded-xl bg-gray-950 border border-gray-800 space-y-1">
                    <span className="text-gray-500 font-bold uppercase text-[9px]">Track</span>
                    <p className="font-bold text-white">{track.name}</p>
                    <p className="text-[10px] text-gray-400">{track.level}</p>
                  </div>
                )}
                {sprint && (
                  <div className="p-3 rounded-xl bg-gray-950 border border-gray-800 space-y-1">
                    <span className="text-gray-500 font-bold uppercase text-[9px]">Sprint</span>
                    <p className="font-bold text-white">{sprint.name}</p>
                    <p className="text-[10px] text-gray-400">{sprint.objective}</p>
                  </div>
                )}
              </div>
            )}

            {/* Experience Overview */}
            {experience ? (
              <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-indigo-300 font-bold uppercase tracking-wider text-[10px]">Experience Challenge</span>
                  {experience.complexity && (
                    <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[9px] font-bold">
                      {experience.complexity}
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-white">{experience.title}</p>
                <button
                  onClick={() => setActiveView("CHALLENGE")}
                  className="w-full mt-2 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] transition text-center"
                >
                  View Full Challenge ↗
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-1">
                <span className="text-indigo-300 font-bold uppercase tracking-wider text-[10px]">Experience Challenge</span>
                <p className="text-[11px] text-gray-500 italic">No challenge was linked to this booking.</p>
              </div>
            )}

            {/* Submission Quick Access */}
            <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-emerald-400 font-bold uppercase tracking-wider text-[10px]">Engineer Solution</span>
                <span className="text-gray-400 text-[10px]">{submission ? submission.status : experience ? "Pending" : "—"}</span>
              </div>
              {submission ? (
                <>
                  <p className="text-[11px] text-gray-300">Submitted solution available for review.</p>
                  <button
                    onClick={() => setActiveView("SUBMISSION")}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition text-center"
                  >
                    View Submission Code ↗
                  </button>
                </>
              ) : (
                <p className="text-[11px] text-gray-500 italic">
                  {experience ? "No submission has been made for this experience yet." : "Link a challenge when booking to see the engineer's submission here."}
                </p>
              )}
            </div>
          </div>
        )}

        {activeView === "CHALLENGE" && !experience && (
          <div className="p-6 rounded-2xl bg-gray-950 border border-gray-800 text-center space-y-2">
            <p className="text-gray-400 font-bold">No challenge linked</p>
            <p className="text-[11px] text-gray-500">This session was booked without linking a challenge.</p>
          </div>
        )}

        {activeView === "CHALLENGE" && experience && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-indigo-400 font-bold text-[10px] uppercase">Problem Statement</span>
                {experience.complexity && (
                  <span className="px-2 py-0.5 rounded bg-indigo-900/60 text-indigo-300 text-[9px] font-bold">
                    {experience.complexity}
                  </span>
                )}
              </div>
              <h4 className="text-sm font-bold text-white">{experience.title}</h4>
              <p className="text-[11px] text-gray-300 leading-relaxed whitespace-pre-wrap">{experience.context}</p>
            </div>

            {experience.whyExplanation && (
              <div className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/30 space-y-1.5">
                <span className="text-amber-400 font-bold text-[10px] uppercase">Engineering Why</span>
                <p className="text-[11px] text-amber-200/90 leading-relaxed">{experience.whyExplanation}</p>
              </div>
            )}

            {experience.requirements && experience.requirements.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
                <span className="text-gray-400 font-bold text-[10px] uppercase">Key Requirements</span>
                <ul className="space-y-1.5 text-[11px] text-gray-300">
                  {experience.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-indigo-400 font-bold">•</span>
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeView === "SUBMISSION" && (
          <div className="space-y-4">
            {submission ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <div>
                    <span className="text-[10px] text-gray-500 font-bold uppercase">Submitted</span>
                    <p className="font-bold text-white">{new Date(submission.createdAt).toLocaleString()}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                    {submission.status}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
                  <span className="text-gray-400 font-bold text-[10px] uppercase">Submitted solution</span>
                  <pre className="p-3 rounded-xl bg-gray-900 border border-gray-800 text-[11px] text-indigo-200 overflow-x-auto whitespace-pre-wrap font-mono max-h-96">
                    {submission.content}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-gray-950 border border-gray-800 text-center space-y-2">
                <span className="text-2xl">📝</span>
                <p className="text-gray-400 font-bold">No Submission Yet</p>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  No submission has been made for this experience yet.
                </p>
              </div>
            )}
          </div>
        )}

        {activeView === "REVIEWS" && (
          <div className="space-y-4">
            {reviews && reviews.length > 0 ? (
              reviews.map((rev) => (
                <div key={rev.id} className="p-3.5 rounded-2xl bg-gray-950 border border-gray-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{rev.reviewerName}</span>
                    <span className="text-[10px] text-indigo-400">{rev.decision ?? rev.reviewerRole ?? ""}</span>
                  </div>
                  <p className="text-[11px] text-gray-300">{rev.overallAssessment}</p>
                </div>
              ))
            ) : (
              <div className="p-6 rounded-2xl bg-gray-950 border border-gray-800 text-center space-y-2">
                <span className="text-2xl">💬</span>
                <p className="text-gray-400 font-bold">No Previous Reviews</p>
                <p className="text-[11px] text-gray-500">
                  No reviews yet for this submission.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
