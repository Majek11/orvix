"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface ResumeState {
  milestone: string;
  description: string;
  url: string;
  resourceId: string | null;
}

export function ResumeJourney() {
  const [resumeState, setResumeState] = useState<ResumeState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWithAuth("/journey/resume")
      .then(data => {
        setResumeState(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="bg-[#FAFAFA] border border-gray-200 rounded-2xl p-6 mb-12 animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
        <div className="h-4 bg-gray-200 rounded w-1/2"></div>
      </div>
    );
  }

  if (!resumeState || resumeState.milestone === "unknown") {
    return null;
  }

  return (
    <div className="bg-[#266DF0]/5 border border-[#266DF0]/10 rounded-2xl p-8 mb-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] mb-2">Resume Journey</div>
        <h3 className="text-xl font-medium tracking-tight text-gray-900">{resumeState.description}</h3>
      </div>
      <Link 
        href={resumeState.url}
        onClick={(e) => {
          fetchWithAuth("/journey/milestone", {
            method: "POST",
            body: JSON.stringify({ milestone: "journey_resumed", resourceId: resumeState.resourceId })
          }).catch(() => {});
        }}
        className="inline-flex items-center justify-center space-x-2 bg-[#266DF0] text-white px-6 py-3 rounded-full text-xs font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors shadow-sm whitespace-nowrap"
      >
        <span>Continue</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
