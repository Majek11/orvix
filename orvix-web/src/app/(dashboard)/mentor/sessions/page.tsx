"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchMentorSessions, BookedSession, TOPIC_LABELS } from "@/lib/mentorshipApi";

export default function MentorSessionsPage() {
  const [sessions, setSessions] = useState<BookedSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMentorSessions()
      .then(setSessions)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const upcoming = sessions.filter((s) => s.status === "SCHEDULED" || s.status === "PENDING");
  const past = sessions.filter((s) => s.status !== "SCHEDULED" && s.status !== "PENDING");

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    } catch {
      return isoString;
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* Live Active Session Highlight Banner */}
      {upcoming.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-gray-900 rounded-3xl border border-indigo-500/30 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold tracking-widest text-indigo-400 uppercase bg-indigo-950/80 px-3 py-1 rounded-full border border-indigo-800/50">
              ⚡ YOUR NEXT MENTORING SESSION
            </span>
            <span className="text-xs font-mono text-emerald-400 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              READY TO JOIN
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                Student Engineer: {upcoming[0].engineerName}
              </h2>
              <p className="text-xs text-gray-300 font-mono mt-1">
                Topic: {TOPIC_LABELS[upcoming[0].topic] || upcoming[0].topic} · {formatDate(upcoming[0].scheduledStart)} at {formatTime(upcoming[0].scheduledStart)}
              </p>
            </div>
            <Link
              href={`/meet/${upcoming[0].id}`}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/30 transition-all text-center whitespace-nowrap"
            >
              JOIN ORVIX MEET ↗
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Mentor Sessions Dashboard
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage your booked 1-on-1 mentoring sessions and student context notes.
          </p>
        </div>
        <Link
          href="/mentor/scheduling"
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors self-start"
        >
          Scheduling Settings
        </Link>
      </div>

      {loading ? (
        <div className="text-center py-16 text-xs font-mono uppercase tracking-widest text-gray-400 animate-pulse">
          Loading mentor sessions...
        </div>
      ) : sessions.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-dashed border-gray-300 dark:border-gray-800 p-8 space-y-3">
          <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">No sessions booked yet.</p>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            Ensure your scheduling integration is connected and your profile is published to accept bookings.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="text-xs font-mono font-bold text-gray-400 uppercase tracking-widest">
              Upcoming Mentoring Sessions ({upcoming.length})
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-xs text-gray-400 font-mono italic">No upcoming sessions scheduled.</p>
            ) : (
              <div className="space-y-4">
                {upcoming.map((session) => (
                  <MentorSessionCard key={session.id} session={session} formatDate={formatDate} formatTime={formatTime} />
                ))}
              </div>
            )}
          </div>

          {past.length > 0 && (
            <div className="space-y-4 pt-6 border-t border-gray-200 dark:border-gray-800">
              <h2 className="text-xs font-mono font-bold text-gray-400 uppercase tracking-widest">
                Past Sessions ({past.length})
              </h2>
              <div className="space-y-4">
                {past.map((session) => (
                  <MentorSessionCard key={session.id} session={session} formatDate={formatDate} formatTime={formatTime} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MentorSessionCard({
  session,
  formatDate,
  formatTime,
}: {
  session: BookedSession;
  formatDate: (s: string) => string;
  formatTime: (s: string) => string;
}) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-sm">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-extrabold uppercase px-2.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300">
            {TOPIC_LABELS[session.topic] || session.topic}
          </span>
          <span
            className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-md ${
              session.status === "SCHEDULED"
                ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                : session.status === "CANCELLED"
                ? "bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
            }`}
          >
            {session.status}
          </span>
        </div>

        <h3 className="text-base font-bold text-gray-900 dark:text-white">
          Mentoring Student: {session.engineerName}
        </h3>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-gray-500 dark:text-gray-400">
          <span>📅 {formatDate(session.scheduledStart)}</span>
          <span>🕒 {formatTime(session.scheduledStart)} - {formatTime(session.scheduledEnd)} ({session.timezone})</span>
        </div>

        {session.context && (
          <div className="mt-2 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300">
            <span className="font-bold block text-[11px] font-mono text-gray-400 uppercase">Student Context Note:</span>
            &ldquo;{session.context}&rdquo;
          </div>
        )}
      </div>

      <div>
        {session.status === "SCHEDULED" ? (
          <Link
            href={`/meet/${session.id}`}
            className="px-5 py-2.5 text-xs font-extrabold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 transition-all uppercase tracking-wider block text-center whitespace-nowrap"
          >
            JOIN ORVIX MEET ↗
          </Link>
        ) : (
          <span className="text-xs font-mono text-gray-400 font-semibold">{session.status}</span>
        )}
      </div>
    </div>
  );
}
