"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GitHubWorkflowManager } from "@/components/github/GitHubWorkflowManager";

interface WorkspaceData {
  id?: string;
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
  assignment: {
    category: string;
    title: string;
    description: string;
    businessContext: string;
    engineeringContext: string;
    requirements: string;
    estimatedMinutes: number;
    difficulty: string;
    acceptanceCriteria: string[];
    engineeringNotes: string[];
    completionRequirements: string[];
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
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Preparing your workspace...</div>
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
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-6 md:pt-10 pb-24 flex flex-col md:flex-row gap-8 md:gap-12">
      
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
            <span className="px-2 py-1 bg-[#266DF0]/10 text-[#266DF0] text-[10px] font-bold uppercase tracking-widest rounded-md">
              {data.assignment.category}
            </span>
            <span className="px-2 py-1 bg-gray-100 text-gray-600 text-[10px] font-bold uppercase tracking-widest rounded-md">
              {data.assignment.difficulty} • ~{data.assignment.estimatedMinutes} MIN
            </span>
          </div>
          <h1 className="text-3xl font-medium tracking-tight mb-4">{data.assignment.title}</h1>
          <p className="text-gray-500 text-lg leading-relaxed">{data.assignment.description}</p>
        </div>

        <div className="space-y-12">
          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Business Context</h2>
            <p className="text-gray-800 leading-relaxed whitespace-pre-wrap">{data.assignment.businessContext}</p>
          </div>

          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] mb-4">Engineering Context</h2>
            <div className="bg-[#FAFAFA] border border-gray-200 p-6 rounded-lg text-sm text-gray-700 leading-relaxed font-mono whitespace-pre-wrap">
              {data.assignment.engineeringContext}
            </div>
          </div>

          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Requirements</h2>
            <div className="prose prose-sm text-gray-800 whitespace-pre-wrap font-medium">
              {data.assignment.requirements}
            </div>
          </div>

          {data.assignment.acceptanceCriteria.length > 0 && (
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Acceptance Criteria</h2>
              <ul className="space-y-3">
                {data.assignment.acceptanceCriteria.map((ac, idx) => (
                  <li key={idx} className="flex items-start">
                    <div className="shrink-0 mt-1 mr-3 w-4 h-4 rounded border border-gray-300 flex items-center justify-center">
                    </div>
                    <span className="text-gray-800 text-sm">{ac}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.assignment.completionRequirements.length > 0 && (
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Completion Requirements</h2>
              <div className="bg-blue-50 border border-blue-100 p-6 rounded-lg">
                <ul className="space-y-3">
                  {data.assignment.completionRequirements.map((cr, idx) => (
                    <li key={idx} className="flex items-start text-sm text-[#266DF0] font-medium">
                      <span className="mr-3">→</span>
                      <span>{cr}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {data.assignment.engineeringNotes.length > 0 && (
            <div>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Team Notes</h2>
              <div className="space-y-4">
                {data.assignment.engineeringNotes.map((note, idx) => {
                  const [role, content] = note.split(": ");
                  return (
                    <div key={idx} className="border-l-4 border-gray-200 pl-4 py-1 text-sm text-gray-600">
                      <span className="font-bold text-gray-800 block text-xs uppercase tracking-wider mb-1">{role}</span>
                      <span className="italic whitespace-pre-wrap">{content || role}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          
          <div className="pt-8 border-t border-gray-200">
            {data.id ? (
              <GitHubWorkflowManager assignmentId={data.id} />
            ) : (
              <div>
                <Link href="/journey/workspace/pull-request" className="inline-block bg-black text-white px-8 py-4 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors w-full md:w-auto shadow-md text-center">
                  Submit Contribution
                </Link>
                <p className="text-xs text-gray-400 mt-4 text-center md:text-left">Click to simulate submitting a Pull Request for this assignment.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
