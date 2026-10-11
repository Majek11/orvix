"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import EngineerCompetencySummaryCard from "@/components/competency/EngineerCompetencySummaryCard";

interface SimulationData {
  company: {
    name: string;
    industry: string;
  };
  team: {
    name: string;
  };
  sprint: {
    title: string;
    goal: string;
  };
  assignment: {
    taskTitle: string;
    difficulty: string;
  };
}

export default function SimulationPage() {
  const [data, setData] = useState<SimulationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth('/journey/simulation')
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch(err => {
        if (err.message.includes('failed') || err.message.includes('token')) {
          router.push('/login');
        } else {
          router.push('/journey/catalog');
        }
      });
  }, [router]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Initializing Simulation Engine...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-red-500 font-medium bg-red-50 p-6 rounded-lg border border-red-100">
          Simulation Error: {error}
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex-1 w-full max-w-4xl mx-auto px-8 pt-16 pb-24">
      <div className="mb-12 space-y-6">
        <div>
          <h1 className="text-4xl font-medium tracking-tight mb-2">Welcome to {data.company.name}.</h1>
          <p className="text-gray-500">{data.company.industry} Simulator</p>
        </div>

        <EngineerCompetencySummaryCard />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="space-y-12">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] mb-3">You Joined</div>
            <div className="bg-white border border-gray-200 p-6 rounded-xl shadow-sm">
              <h2 className="text-xl font-medium tracking-tight">{data.team.name}</h2>
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Current Sprint</div>
            <div className="bg-gray-50 border border-gray-100 p-6 rounded-xl">
              <h3 className="text-lg font-medium tracking-tight mb-2">{data.sprint.title}</h3>
              <p className="text-sm text-gray-500">{data.sprint.goal}</p>
            </div>
          </div>
        </div>

        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] mb-3">Your Assignment</div>
          <div className="bg-white border-2 border-[#266DF0] p-8 rounded-xl shadow-md flex flex-col h-full justify-between">
            <div>
              <span className="inline-block px-2 py-1 bg-blue-50 text-[#266DF0] text-[10px] font-bold uppercase tracking-widest rounded-md mb-4">
                {data.assignment.difficulty}
              </span>
              <h3 className="text-2xl font-medium tracking-tight mb-4 leading-snug">{data.assignment.taskTitle}</h3>
            </div>
            
            <div className="pt-8 border-t border-gray-200">
              <Link href="/journey/workspace" className="inline-block bg-black text-white px-8 py-4 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors shadow-md">
                Enter Workspace
              </Link>
              <p className="text-xs text-gray-400 mt-4">Click to begin the assignment.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
