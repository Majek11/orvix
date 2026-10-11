"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  fetchBookingContext,
  bookSession,
  BookingContext,
  TOPIC_LABELS,
} from "@/lib/mentorshipApi";

export default function BookMentorSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: mentorId } = use(params);
  const router = useRouter();

  const [bookingCtx, setBookingCtx] = useState<BookingContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [topic, setTopic] = useState("SYSTEM_DESIGN");
  const [context, setContext] = useState("");
  const [linkExperience, setLinkExperience] = useState(true);

  // Flow Step: 1 = Context Input, 2 = Provider Scheduling / Confirmation
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchBookingContext(mentorId)
      .then((data) => {
        setBookingCtx(data);
        if (data.topics && data.topics.length > 0) {
          setTopic(data.topics[0]);
        }
      })
      .catch((err) => {
        setError(err.message || "Failed to load booking details.");
      })
      .finally(() => setLoading(false));
  }, [mentorId]);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCtx?.canBook) {
      setError("Booking isn't available for this mentor yet.");
      return;
    }
    setStep(2);
  };

  const handleConfirmBooking = async () => {
    if (!bookingCtx) return;
    setSubmitting(true);
    setError(null);
    try {
      await bookSession(mentorId, {
        topic,
        context,
        experienceId: linkExperience && bookingCtx.activeExperience ? bookingCtx.activeExperience.id : undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      router.push("/sessions?confirmed=true");
    } catch (err: any) {
      setError(err.message || "Failed to confirm session booking.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-xs font-mono uppercase tracking-widest text-gray-400 animate-pulse">
        Loading session booking details...
      </div>
    );
  }

  if (error || !bookingCtx) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-6 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
          {error || "Booking unavailable."}
        </div>
        <Link href="/mentors" className="inline-block text-xs font-semibold text-indigo-600 hover:underline">
          Back to Mentors
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      {/* Breadcrumb */}
      <Link href={`/mentors/${mentorId}`} className="text-xs font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors">
        ← Back to {bookingCtx.mentorName}&apos;s Profile
      </Link>

      <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-8 space-y-8 shadow-sm">
        {/* Header */}
        <div className="border-b border-gray-100 dark:border-gray-800 pb-6">
          <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
            Step {step} of 2 — Mentorship Session Setup
          </span>
          <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">
            Book a 30-Min Session with {bookingCtx.mentorName}
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Your mentor will have access only to the information you choose to share.
          </p>
        </div>

        {step === 1 ? (
          <form onSubmit={handleContinue} className="space-y-6">
            {/* Topic Selection */}
            <div className="space-y-2">
              <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                What would you like help with? *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {Object.entries(TOPIC_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTopic(key)}
                    className={`p-3 rounded-xl text-left border text-xs font-semibold transition-all ${
                      topic === key
                        ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 ring-2 ring-indigo-500/20"
                        : "border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 text-gray-700 dark:text-gray-300 hover:border-gray-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Engineering Context (if active experience exists) */}
            {bookingCtx.activeExperience && (
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                    You&apos;re currently working on:
                  </span>
                  <input
                    type="checkbox"
                    id="linkExp"
                    checked={linkExperience}
                    onChange={(e) => setLinkExperience(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                <label htmlFor="linkExp" className="block text-xs font-mono text-indigo-600 dark:text-indigo-400 cursor-pointer">
                  {bookingCtx.activeExperience.title}
                </label>
                <p className="text-[11px] text-gray-500">
                  Checking this attaches the title of your current Orvix experience to session notes for context.
                </p>
              </div>
            )}

            {/* Context Entry */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-mono font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Tell your mentor what you&apos;re working on (Optional)
                </label>
                <span className="text-[11px] font-mono text-gray-400">
                  {context.length}/500
                </span>
              </div>
              <textarea
                rows={4}
                maxLength={500}
                placeholder="Share relevant architecture details, trade-off questions, or code review links..."
                value={context}
                onChange={(e) => setContext(e.target.value)}
                className="w-full p-3 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md"
            >
              Continue to Scheduling Availability →
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 space-y-2">
              <h3 className="text-xs font-mono font-bold text-indigo-900 dark:text-indigo-200 uppercase tracking-wider">
                Session Summary
              </h3>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-gray-500 dark:text-gray-400">Mentor:</span>{" "}
                  <span className="font-semibold text-gray-900 dark:text-white">{bookingCtx.mentorName}</span>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400">Topic:</span>{" "}
                  <span className="font-semibold text-gray-900 dark:text-white">{TOPIC_LABELS[topic] || topic}</span>
                </div>
              </div>
              {context && (
                <p className="text-xs text-gray-600 dark:text-gray-300 pt-2 border-t border-indigo-100 dark:border-indigo-900/40">
                  &ldquo;{context}&rdquo;
                </p>
              )}
            </div>

            {/* External Scheduling Provider Widget / Launcher */}
            <div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 text-center space-y-4">
              <div className="text-sm font-bold text-gray-900 dark:text-white">
                Select Session Time via Calendly Integration
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                Click below to select an available time on {bookingCtx.mentorName}&apos;s schedule.
              </p>
              {bookingCtx.calendlyUrl && (
                <a
                  href={bookingCtx.calendlyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-5 py-2.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-semibold text-xs transition-colors"
                >
                  Open {bookingCtx.mentorName}&apos;s Calendly Calendar ↗
                </a>
              )}
            </div>

            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 py-3 px-4 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={handleConfirmBooking}
                disabled={submitting}
                className="w-2/3 py-3 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-50 shadow-md"
              >
                {submitting ? "Confirming Session..." : "Confirm & Save MentorSession"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
