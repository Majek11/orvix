"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fetchPublishedMentors, HumanMentor } from "@/lib/mentorshipApi";

export default function MentorsPage() {
  const [mentors, setMentors] = useState<HumanMentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchPublishedMentors()
      .then(setMentors)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = mentors.filter((m) => {
    const q = search.toLowerCase();
    return (
      m.mentorName.toLowerCase().includes(q) ||
      (m.headline && m.headline.toLowerCase().includes(q)) ||
      (m.company && m.company.toLowerCase().includes(q)) ||
      m.expertise.some((e) => e.toLowerCase().includes(q))
    );
  });

  return (
    <PageBody>
      <PageHeader
        title="Mentors"
        description="Experienced engineers you can book for architecture, design and career guidance."
        actions={
          <>
            <Link href="/mentor/scheduling" className={cn(buttonVariants({ variant: "outline" }))}>
              Become a mentor
            </Link>
            <Link href="/sessions" className={cn(buttonVariants())}>
              My sessions
            </Link>
          </>
        }
      />

      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          placeholder="Filter mentors by name, company, or topic (e.g. Distributed Systems, Architecture)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-4 py-3 text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
        />
      </div>

      {/* Mentors Grid */}
      {loading ? (
        <div className="text-center py-16 text-xs font-mono uppercase tracking-widest text-gray-400 animate-pulse">
          Loading mentors...
        </div>
      ) : mentors.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-dashed border-gray-300 dark:border-gray-800 p-8">
          <p className="text-gray-700 dark:text-gray-200 text-sm font-medium">No mentors are listed yet.</p>
          <p className="mt-1 text-gray-500 dark:text-gray-400 text-sm">
            Mentors appear here as they join Orvix. Experienced engineer?
          </p>
          <Link
            href="/mentor/scheduling"
            className="mt-3 inline-block text-xs font-semibold text-indigo-600 hover:underline"
          >
            Become a mentor
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-dashed border-gray-300 dark:border-gray-800 p-8">
          <p className="text-gray-500 dark:text-gray-400 text-sm">No mentors match your search.</p>
          <button
            onClick={() => setSearch("")}
            className="mt-3 text-xs font-semibold text-indigo-600 hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((mentor) => (
            <div
              key={mentor.id}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 flex flex-col justify-between hover:border-indigo-500/50 transition-all shadow-sm"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                      {mentor.mentorName}
                    </h3>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                      {mentor.role || "Senior Engineer"} {mentor.company ? `@ ${mentor.company}` : ""}
                    </p>
                  </div>
                  {mentor.canBook ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      Booking Available
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                      Setup Pending
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3 leading-relaxed">
                  {mentor.headline || mentor.bio || "Available for technical mentorship."}
                </p>

                {mentor.expertise.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {mentor.expertise.map((topic) => (
                      <span
                        key={topic}
                        className="px-2 py-0.5 text-[11px] font-mono bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-md"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-6 mt-4 border-t border-gray-100 dark:border-gray-800/80 flex items-center justify-between">
                <span className="text-xs text-gray-400 font-mono">
                  {mentor.yearsExperience}+ yrs exp
                </span>
                <Link
                  href={`/mentors/${mentor.id}`}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors"
                >
                  View Profile & Book
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageBody>
  );
}
