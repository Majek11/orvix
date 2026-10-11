"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GitHubWorkflowManager } from "@/components/github/GitHubWorkflowManager";
import { EngineerReviewPanel } from "@/components/review/EngineerReviewPanel";
import EngineeringMentorPanel from "@/components/mentor/EngineeringMentorPanel";
import { Skeleton, CardSkeleton } from "@/components/ui/Skeleton";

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

type WorkspaceTab = "spec" | "repo" | "workflow" | "mentor";

export default function WorkspacePage() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("spec");
  const [completedCriteria, setCompletedCriteria] = useState<Record<number, boolean>>({});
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

  const toggleCriteria = (index: number) => {
    setCompletedCriteria(prev => ({ ...prev, [index]: !prev[index] }));
  };

  if (loading) {
    return (
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-8 space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-6 w-2/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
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

  const totalCriteria = data.assignment.acceptanceCriteria.length;
  const doneCriteriaCount = Object.values(completedCriteria).filter(Boolean).length;

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-6 pb-20 flex flex-col space-y-6">
      
      {/* 1. Header & Quick Action Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 md:p-8 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div className="space-y-1">
            <div className="flex items-center space-x-3">
              <span className="px-2.5 py-1 bg-[#266DF0] text-white text-[10px] font-mono font-extrabold uppercase tracking-widest rounded shadow-xs">
                {data.assignment.category}
              </span>
              <span className="px-2.5 py-1 bg-gray-100 text-gray-700 text-[10px] font-mono font-extrabold uppercase tracking-widest rounded border border-gray-200">
                {data.assignment.difficulty} • ~{data.assignment.estimatedMinutes} MIN
              </span>
              <span className="text-xs font-mono text-gray-400">
                {data.company.name} / {data.company.teamName}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 mt-2">
              {data.assignment.title}
            </h1>
          </div>

          {/* Quick Tab Switch Buttons */}
          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={() => setActiveTab("workflow")}
              className="px-4 py-2 bg-[#266DF0] hover:bg-blue-600 text-white rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-colors shadow-xs"
            >
              PR & Review
            </button>
            <button
              onClick={() => setActiveTab("mentor")}
              className="px-4 py-2 bg-slate-900 hover:bg-black text-white rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-colors shadow-xs"
            >
              Ask Mentor
            </button>
          </div>
        </div>

        <p className="text-sm text-gray-600 leading-relaxed max-w-3xl">
          {data.assignment.description}
        </p>

        {/* Acceptance Progress Bar */}
        {totalCriteria > 0 && (
          <div className="pt-2 flex items-center space-x-4">
            <div className="flex-1 bg-gray-100 h-2 rounded-full overflow-hidden border border-gray-200">
              <div
                className="bg-[#266DF0] h-full transition-all duration-300"
                style={{ width: `${Math.round((doneCriteriaCount / totalCriteria) * 100)}%` }}
              />
            </div>
            <span className="text-xs font-mono font-bold text-gray-700">
              {doneCriteriaCount}/{totalCriteria} Criteria Met
            </span>
          </div>
        )}
      </div>

      {/* 2. Main Tabbed Navigation Bar */}
      <div className="flex border-b border-gray-200 space-x-1 overflow-x-auto bg-white rounded-xl p-1.5 border shadow-xs font-mono">
        {(
          [
            { id: "spec", label: "Specification & Criteria" },
            { id: "repo", label: "Dev Environment" },
            { id: "workflow", label: "PR & Code Review" },
            { id: "mentor", label: "Senior AI Mentor" },
          ] as { id: WorkspaceTab; label: string }[]
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all text-center ${
                isActive
                  ? "bg-black text-white shadow-xs font-semibold"
                  : "text-gray-500 hover:text-black hover:bg-gray-50 font-semibold"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3. Tab Content Panels */}
      
      {/* TAB 1: Specification & Criteria */}
      {activeTab === "spec" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            {/* Acceptance Criteria Checklist */}
            {data.assignment.acceptanceCriteria.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">
                  Acceptance Criteria Checklist
                </h2>
                <div className="space-y-2.5">
                  {data.assignment.acceptanceCriteria.map((ac, idx) => {
                    const isChecked = !!completedCriteria[idx];
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleCriteria(idx)}
                        className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-start space-x-3 ${
                          isChecked
                            ? "bg-emerald-50/60 border-emerald-200 text-emerald-950"
                            : "bg-gray-50/60 border-gray-200 text-gray-800 hover:border-gray-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="mt-0.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className={`text-xs leading-relaxed ${isChecked ? "line-through opacity-80 font-medium" : "font-semibold"}`}>
                          {ac}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Business Context */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">Business Context</h2>
              <p className="text-xs text-gray-800 leading-relaxed whitespace-pre-wrap">
                {data.assignment.businessContext}
              </p>
            </div>

            {/* Engineering Context */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#266DF0]">Engineering Context</h2>
              <div className="bg-[#FAFAFA] border border-gray-200 p-4 rounded-lg text-xs text-gray-700 leading-relaxed font-mono whitespace-pre-wrap">
                {data.assignment.engineeringContext}
              </div>
            </div>

            {/* Detailed Requirements */}
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">Detailed Requirements</h2>
              <div className="text-xs text-gray-800 whitespace-pre-wrap leading-relaxed">
                {data.assignment.requirements}
              </div>
            </div>
          </div>

          {/* Right Sidebar: Completion Requirements & Team Notes */}
          <div className="lg:col-span-4 space-y-6">
            {data.assignment.completionRequirements.length > 0 && (
              <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-5 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-widest text-blue-900">
                  Definition of Done
                </h2>
                <ul className="space-y-2">
                  {data.assignment.completionRequirements.map((cr, idx) => (
                    <li key={idx} className="flex items-start text-xs text-blue-900 font-medium">
                      <span className="mr-2 text-blue-500 font-bold">✓</span>
                      <span>{cr}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.assignment.engineeringNotes.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">Team Notes</h2>
                <div className="space-y-3">
                  {data.assignment.engineeringNotes.map((note, idx) => {
                    const [role, content] = note.split(": ");
                    return (
                      <div key={idx} className="border-l-3 border-gray-300 pl-3 py-1 text-xs">
                        <span className="font-bold text-gray-900 block uppercase tracking-wider text-[10px] mb-0.5">
                          {role}
                        </span>
                        <span className="text-gray-600 italic whitespace-pre-wrap">{content || role}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Dev Environment & Repository */}
      {activeTab === "repo" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">Environment & Product</h2>
            <div className="space-y-3 divide-y divide-gray-100 text-xs">
              <div className="pt-2 flex justify-between">
                <span className="text-gray-400 font-mono">Company</span>
                <span className="font-bold text-gray-900">{data.company.name}</span>
              </div>
              <div className="pt-2 flex justify-between">
                <span className="text-gray-400 font-mono">Team</span>
                <span className="font-bold text-gray-800">{data.company.teamName}</span>
              </div>
              {data.product && (
                <div className="pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-400 font-mono">Product</span>
                    <span className="font-bold text-gray-800">{data.product.name}</span>
                  </div>
                  <p className="text-gray-500 text-[11px] leading-relaxed">{data.product.description}</p>
                </div>
              )}
            </div>
          </div>

          {data.repository && (
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">Repository Specification</h2>
              <div className="bg-gray-900 text-gray-100 p-4 rounded-lg font-mono text-xs space-y-3">
                <div className="flex justify-between border-b border-gray-800 pb-2">
                  <span className="text-gray-500">repo_name</span>
                  <span className="text-emerald-400 font-bold">{data.repository.name}</span>
                </div>
                <div className="flex justify-between border-b border-gray-800 pb-2">
                  <span className="text-gray-500">primary_lang</span>
                  <span className="text-blue-400">{data.repository.language}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">framework</span>
                  <span className="text-purple-400">{data.repository.framework}</span>
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 text-xs space-y-2 font-mono">
                <div className="text-gray-400 font-bold uppercase text-[10px]">Simulated Git Commands</div>
                <div className="text-gray-800">git clone https://github.com/{data.company.name.toLowerCase()}/{data.repository.name}.git</div>
                <div className="text-gray-800">git checkout -b feature/{data.assignment.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PR & Code Review Workflow */}
      {activeTab === "workflow" && (
        <div className="space-y-8">
          {data.id ? (
            <>
              <GitHubWorkflowManager assignmentId={data.id} />
              <div className="pt-6 border-t border-gray-200">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">
                  Engineering Review & Iteration Feedback
                </h2>
                <EngineerReviewPanel assignmentId={data.id} />
              </div>
            </>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center space-y-4">
              <h3 className="font-bold text-base text-gray-900">Simulate PR Submission</h3>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                Ready to submit your changes? Click below to generate a simulated Pull Request for reviewer feedback.
              </p>
              <Link
                href="/journey/workspace/pull-request"
                className="inline-block bg-black text-white px-8 py-3 rounded-lg text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors shadow-sm"
              >
                Submit Contribution →
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Senior AI Mentor */}
      {activeTab === "mentor" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-purple-900">
                Senior Engineering Mentor
              </h2>
              <p className="text-xs text-gray-500">
                Socratic coaching tailored to {data.assignment.title}
              </p>
            </div>
          </div>

          {data.id ? (
            <EngineeringMentorPanel
              assignmentId={data.id}
              companyName={data.company.name}
              productName={data.product?.name}
            />
          ) : (
            <div className="p-8 text-center bg-gray-50 rounded-xl text-xs text-gray-500">
              Mentor context will be attached once an assignment instance is active.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

