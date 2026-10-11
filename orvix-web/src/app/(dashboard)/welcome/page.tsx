"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { useStoredUserName } from "@/lib/useStoredUserName";

interface ExperienceSummary {
  id: string;
  title: string;
  completed: boolean;
}

interface ReceivedReview {
  reviewId: string;
  experienceTitle: string;
  feedback: string;
  reviewedAt: string;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function WelcomePage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const firstName = useStoredUserName().split(/\s+/)[0] || "";
  const [completedCount, setCompletedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [latestReview, setLatestReview] = useState<ReceivedReview | null>(null);
  const [nextExperienceId, setNextExperienceId] = useState<string | null>(null);
  const [nextExperienceTitle, setNextExperienceTitle] = useState<string>("No active scenarios");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetchWithAuth('/experiences') as Promise<ExperienceSummary[]>,
      (fetchWithAuth('/reviews/received') as Promise<ReceivedReview[]>).catch(() => [] as ReceivedReview[]),
    ])
    .then(([experiences, reviews]) => {
      setTotalCount(experiences.length);
      setCompletedCount(experiences.filter((exp) => exp.completed).length);

      // Find first incomplete experience
      const nextExp = experiences.find((exp) => !exp.completed);
      if (nextExp) {
        setNextExperienceId(nextExp.id);
        setNextExperienceTitle(nextExp.title);
      }

      const newest = [...reviews].sort((a, b) => (b.reviewedAt || "").localeCompare(a.reviewedAt || ""))[0];
      setLatestReview(newest ?? null);
      setLoaded(true);
    })
    .catch(err => {
      if (err.message.includes('failed') || err.message.includes('token')) {
        router.push('/login');
      } else {
        setError(err.message);
      }
    });
  }, [router]);

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="border border-gray-200 p-8 max-w-lg w-full text-center bg-white rounded-md">
          <div className="text-red-500 font-bold mb-2 text-sm uppercase tracking-widest">Error Loading Profile</div>
          <p className="text-gray-600 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="flex-1 flex items-center justify-center font-bold text-xs text-gray-300 animate-pulse uppercase tracking-widest">
        Loading Profile...
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row max-w-6xl mx-auto w-full pt-16 px-8">
      {/* Left Column: Utility Dashboard */}
      <div className="flex-1 md:pr-24 flex flex-col">
        <h1 className="text-3xl font-medium tracking-tight mb-10">
          {greeting()}{firstName ? `, ${firstName}` : ""}.
        </h1>
        
        <div className="space-y-12">
          <div>
            <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4">Your Progress</h3>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center font-bold text-gray-500 text-sm">
                {completedCount}
              </div>
              <div>
                <div className="font-semibold text-lg">
                  {completedCount === 0 ? "Just getting started" : "Scenarios completed"}
                </div>
                <div className="text-sm text-gray-500">
                  {completedCount} of {totalCount} scenarios completed
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4">Recent Feedback</h3>
            {latestReview ? (
              <div className="border-l-2 border-gray-200 pl-4 py-1">
                <div className="text-xs font-semibold text-gray-500 mb-1">{latestReview.experienceTitle}</div>
                <p className="text-sm text-gray-600 leading-relaxed italic line-clamp-3">
                  &ldquo;{latestReview.feedback}&rdquo;
                </p>
                <Link href="/reviews" className="mt-2 inline-block text-xs font-bold uppercase tracking-widest text-[#266DF0] hover:underline">
                  Read Full Review →
                </Link>
              </div>
            ) : (
              <p className="text-sm text-gray-500 leading-relaxed">
                No feedback yet. Complete a scenario and your first review will appear here.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Up Next */}
      <div className="flex-1 flex flex-col pt-12 md:pt-0">
        <div className="text-xs font-bold tracking-widest uppercase mb-4 text-gray-400">Up Next</div>
        
        <div className="bg-white border border-gray-200 p-10 rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center space-x-3 mb-6">
            <span className="w-2 h-2 bg-[#266DF0] rounded-full"></span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Active Module</span>
          </div>
          
          <h2 className="text-2xl font-medium tracking-tight mb-8">{nextExperienceTitle}</h2>
          
          <div className="mb-12" />

          <button 
            onClick={() => nextExperienceId && router.push(`/experiences/${nextExperienceId}`)}
            disabled={!nextExperienceId}
            className="w-full bg-[#266DF0] text-white py-4 rounded-lg text-xs font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors shadow-[0_4px_14px_0_rgb(38,109,240,0.39)] disabled:opacity-50 disabled:shadow-none flex justify-center items-center space-x-2"
          >
            <span>{nextExperienceId ? "ENTER SCENARIO" : "ALL COMPLETED"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
