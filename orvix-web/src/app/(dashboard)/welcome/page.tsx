"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

interface JourneyData {
  name: string;
  nextExperience: string;
  estimatedTime: string;
  hasCompletedFirstExperience: boolean;
}

export default function WelcomePage() {
  const router = useRouter();
  const [journey, setJourney] = useState<JourneyData | null>(null);
  const [nextExperienceId, setNextExperienceId] = useState<string | null>(null);
  const [nextExperienceTitle, setNextExperienceTitle] = useState<string>("No active scenarios");
  const [error, setError] = useState("");

  useEffect(() => {
    // Fetch profile and experiences
    Promise.all([
      fetchWithAuth('/engineer/journey'),
      fetchWithAuth('/experiences')
    ])
    .then(([journeyData, experiences]) => {
      setJourney(journeyData);
      
      // Find first incomplete experience
      const nextExp = experiences.find((exp: any) => !exp.completed);
      if (nextExp) {
        setNextExperienceId(nextExp.id);
        setNextExperienceTitle(nextExp.title);
      }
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

  if (!journey) {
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
          Good evening, {journey.name}.
        </h1>
        
        <div className="space-y-12">
          <div>
            <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4">Current Phase</h3>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center font-bold text-gray-400 text-sm">01</div>
              <div>
                <div className="font-semibold text-lg">System Fundamentals</div>
                <div className="text-sm text-gray-500">2 of 10 Scenarios Completed</div>
              </div>
            </div>
          </div>
          
          <div>
            <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4">Recent Feedback</h3>
            <div className="border-l-2 border-gray-200 pl-4 py-1">
              <p className="text-sm text-gray-600 leading-relaxed italic">
                "Your reflection on the Redis caching layer demonstrated strong understanding of cache stampedes, but missed the implications of stale data during a network partition..."
              </p>
              <div className="mt-2 text-xs font-bold uppercase tracking-widest text-[#266DF0] cursor-pointer hover:underline">Read Full Review →</div>
            </div>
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
          
          <div className="flex flex-wrap gap-2 mb-12">
            <div className="px-3 py-1 bg-blue-50 text-[#266DF0] rounded-full text-[10px] font-bold uppercase tracking-widest">
              System Design
            </div>
            <div className="px-3 py-1 bg-gray-50 text-gray-500 rounded-full text-[10px] font-bold uppercase tracking-widest">
              {journey.estimatedTime}
            </div>
          </div>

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
