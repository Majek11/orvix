"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface WorkspaceData {
  company: {
    name: string;
    teamName: string;
  };
  product?: {
    name: string;
    description: string;
  };
  repository?: {
    name: string;
    language: string;
    framework: string;
  };
  task: {
    title: string;
    priority: string;
    difficulty: string;
    problemStatement: string;
    technicalContext: string;
    acceptanceCriteria: string;
    engineeringNotes: string;
  };
}

export default function WorkspacePage() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth('/journey/workspace')
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch(err => {
        if (err.message.includes('failed') || err.message.includes('token')) {
          router.push('/login');
        } else {
          setError(err.message);
          setLoading(false);
        }
      });
  }, [router]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Loading Workspace...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 flex-col space-y-4">
        <div className="text-red-500 font-medium bg-red-50 p-6 rounded-lg border border-red-100">
          Workspace Error: {error}
        </div>
        <Link href="/journey/catalog" className="text-xs font-bold uppercase tracking-widest hover:underline">
          Return to Catalog
        </Link>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-8 pt-10 pb-24 flex flex-col md:flex-row gap-12">
      
      {/* Sidebar: System Context */}
      <div className="w-full md:w-1/3 shrink-0 space-y-8">
        <div>
          <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Environment</h2>
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
            <div>
              <span className="block text-[9px] font-bold uppercase tracking-widest text-gray-400">Company</span>
              <span className="font-medium">{data.company.name}</span>
            </div>
            <div>
              <span className="block text-[9px] font-bold uppercase tracking-widest text-gray-400">Team</span>
              <span className="font-medium text-gray-800">{data.company.teamName}</span>
            </div>
            {data.product && (
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-widest text-gray-400">Product</span>
                <span className="font-medium text-gray-800">{data.product.name}</span>
                <p className="text-xs text-gray-500 mt-1">{data.product.description}</p>
              </div>
            )}
          </div>
        </div>

        {data.repository && (
          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Repository Context</h2>
            <div className="bg-gray-50 border border-gray-100 rounded-xl p-5 font-mono text-sm space-y-3">
              <div className="flex justify-between items-center border-b border-gray-200 pb-2">
                <span className="text-gray-500">repo</span>
                <span className="text-gray-900 font-bold">{data.repository.name}</span>
              </div>
              <div className="flex justify-between items-center border-b border-gray-200 pb-2">
                <span className="text-gray-500">lang</span>
                <span className="text-[#266DF0]">{data.repository.language}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">framework</span>
                <span className="text-[#266DF0]">{data.repository.framework}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Content: The Assignment */}
      <div className="w-full md:w-2/3">
        <div className="mb-8 border-b border-gray-200 pb-6">
          <div className="flex items-center space-x-3 mb-4">
            <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest rounded-md ${data.task.priority === 'HIGH' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-[#266DF0]'}`}>
              {data.task.priority} PRIORITY
            </span>
            <span className="px-2 py-1 bg-gray-100 text-gray-600 text-[10px] font-bold uppercase tracking-widest rounded-md">
              {data.task.difficulty}
            </span>
          </div>
          <h1 className="text-3xl font-medium tracking-tight mb-2">{data.task.title}</h1>
        </div>

        <div className="space-y-10">
          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Problem Statement</h2>
            <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{data.task.problemStatement}</p>
          </div>

          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] mb-3">Technical Context</h2>
            <div className="bg-[#FAFAFA] border border-gray-200 p-6 rounded-lg text-sm text-gray-700 leading-relaxed font-mono whitespace-pre-wrap">
              {data.task.technicalContext}
            </div>
          </div>

          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Acceptance Criteria</h2>
            <div className="prose prose-sm text-gray-800 whitespace-pre-wrap">
              {data.task.acceptanceCriteria}
            </div>
          </div>

          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Engineering Notes</h2>
            <div className="border-l-4 border-[#266DF0] pl-6 py-2 text-gray-600 text-sm italic whitespace-pre-wrap">
              "{data.task.engineeringNotes}"
            </div>
          </div>
          
          <div className="pt-8 border-t border-gray-200">
            <Link href="/journey/workspace/pull-request" className="inline-block bg-black text-white px-8 py-4 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors w-full md:w-auto shadow-md text-center">
              Submit Contribution
            </Link>
            <p className="text-xs text-gray-400 mt-4 text-center md:text-left">Click to simulate submitting a Pull Request for this assignment.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
