"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { fetchMentorById, HumanMentor } from "@/lib/mentorshipApi";
import { fetchWithAuth } from "@/lib/api";

export default function MentorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [mentor, setMentor] = useState<HumanMentor | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchMentorById(id),
      fetchWithAuth("/auth/me").then((res: any) => res.id || res.userId).catch(() => null),
    ])
      .then(([m, userId]) => {
        setMentor(m);
        setCurrentUserId(userId);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-xs font-mono uppercase tracking-widest text-gray-400 animate-pulse">
        Loading mentor profile...
      </div>
    );
  }

  if (!mentor) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Mentor Not Found</h2>
        <Link href="/mentors" className="mt-4 inline-block text-xs font-semibold text-indigo-600 hover:underline">
          Back to Mentors
        </Link>
      </div>
    );
  }

  const isSelf = currentUserId === mentor.userId;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <Link href="/mentors" className="text-xs font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors">
        ← Back to Mentors
      </Link>

      <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-8 space-y-8 shadow-sm">
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-gray-100 dark:border-gray-800">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">
                {mentor.mentorName}
              </h1>
              {mentor.canBook && (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  Available for Booking
                </span>
              )}
            </div>
            <p className="text-base text-indigo-600 dark:text-indigo-400 font-semibold">
              {mentor.role || "Senior Software Engineer"} {mentor.company ? `@ ${mentor.company}` : ""}
            </p>
            <p className="text-xs text-gray-400 font-mono">
              {mentor.yearsExperience}+ Years of Industry Experience
            </p>
          </div>

          {/* Booking Action */}
          <div>
            {isSelf ? (
              <Link
                href="/mentor/scheduling"
                className="px-6 py-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                Manage My Scheduling Config
              </Link>
            ) : mentor.canBook ? (
              <Link
                href={`/mentors/${mentor.id}/book`}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-lg shadow-indigo-500/20 transition-all block text-center uppercase tracking-wider"
              >
                BOOK A SESSION
              </Link>
            ) : (
              <div className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800/80 text-xs text-gray-500 font-medium text-center">
                Booking isn&apos;t available yet.
              </div>
            )}
          </div>
        </div>

        {/* Bio Section */}
        <div className="space-y-3">
          <h2 className="text-xs font-mono font-bold text-gray-400 uppercase tracking-widest">
            About the Mentor
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
            {mentor.bio || mentor.headline || "No bio provided."}
          </p>
        </div>

        {/* Expertise Topics */}
        {mentor.expertise.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-mono font-bold text-gray-400 uppercase tracking-widest">
              Mentoring Topics & Expertise
            </h2>
            <div className="flex flex-wrap gap-2">
              {mentor.expertise.map((topic) => (
                <span
                  key={topic}
                  className="px-3 py-1 text-xs font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-lg"
                >
                  {topic}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Session Info Card */}
        <div className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 flex items-center justify-between text-xs text-indigo-900 dark:text-indigo-200">
          <div>
            <span className="font-bold">Standard Mentoring Session:</span> 30-minute 1-on-1 technical consultation via video.
          </div>
          <div className="font-mono text-gray-500 dark:text-gray-400">
            30 Mins
          </div>
        </div>
      </div>
    </div>
  );
}
