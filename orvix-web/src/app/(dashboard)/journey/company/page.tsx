"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface CompanyHome {
  id: string;
  name: string;
  industry: string;
  description: string;
  mission: string;
  engineeringCulture: string;
  technicalPhilosophy: string;
  myTeam: {
    id: string;
    name: string;
    description: string;
    responsibilities: string;
    currentInitiative: string;
  } | null;
  activeInitiatives: {
    id: string;
    title: string;
    description: string;
    status: string;
  }[];
  engineeringConstraints: string[];
  history: {
    title: string;
    description: string;
    eventDate: string;
  }[];
}

const componentTypeColors: Record<string, string> = {
  SERVICE: "bg-blue-50 border-blue-200 text-blue-900",
  DATABASE: "bg-emerald-50 border-emerald-200 text-emerald-900",
  CACHE: "bg-amber-50 border-amber-200 text-amber-900",
  GATEWAY: "bg-violet-50 border-violet-200 text-violet-900",
  EXTERNAL: "bg-rose-50 border-rose-200 text-rose-900",
  MESSAGE_BROKER: "bg-orange-50 border-orange-200 text-orange-900",
  MONITORING: "bg-slate-50 border-slate-200 text-slate-900",
  INFRASTRUCTURE: "bg-cyan-50 border-cyan-200 text-cyan-900",
};

export default function CompanyHomePage() {
  const [data, setData] = useState<CompanyHome | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "culture" | "history">("overview");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth("/company")
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (err.message?.includes("token") || err.message?.includes("401")) {
          router.push("/login");
        } else {
          setError(err.message || "Failed to load company");
          setLoading(false);
        }
      });
  }, [router]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-gray-200 border-t-black rounded-full animate-spin" />
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
            Loading engineering world...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-red-500 font-medium">{error || "Company not found"}</p>
          <Link
            href="/journey/catalog"
            className="text-xs font-bold uppercase tracking-widest hover:underline"
          >
            Join a Company
          </Link>
        </div>
      </div>
    );
  }

  const industryColors: Record<string, string> = {
    FinTech: "bg-emerald-100 text-emerald-800",
    "Media Platform": "bg-violet-100 text-violet-800",
    "E-commerce": "bg-blue-100 text-blue-800",
  };
  const industryColor = industryColors[data.industry] || "bg-gray-100 text-gray-800";

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Company Header */}
      <div className="mb-10 border-b border-gray-200 dark:border-gray-800 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Company World & Domain
        </p>
        <div className="flex items-center gap-3 mb-2">
          <span className="px-2.5 py-1 rounded text-[10px] font-mono font-extrabold uppercase tracking-widest bg-[#266DF0] text-white shadow-xs">
            {data.industry}
          </span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-2">{data.name}</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 max-w-2xl leading-relaxed">{data.description}</p>
        {data.mission && (
          <blockquote className="mt-4 border-l-4 border-[#266DF0] pl-4 italic text-gray-700 text-sm max-w-2xl">
            &ldquo;{data.mission}&rdquo;
          </blockquote>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-8">
          {/* My Team */}
          {data.myTeam && (
            <section>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Your Team</h2>
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold">{data.myTeam.name}</h3>
                    <p className="text-gray-500 text-sm mt-1">{data.myTeam.description}</p>
                  </div>
                  <Link
                    href={`/journey/company/team`}
                    className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-black border border-gray-200 rounded-lg px-3 py-2 transition-colors"
                  >
                    View Team →
                  </Link>
                </div>
                {data.myTeam.currentInitiative && (
                  <div className="bg-black text-white rounded-xl px-4 py-3 inline-flex items-center gap-2">
                    <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                    <span className="text-xs font-bold uppercase tracking-widest">
                      Active Initiative:
                    </span>
                    <span className="text-sm font-medium">{data.myTeam.currentInitiative}</span>
                  </div>
                )}
                {data.myTeam.responsibilities && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Responsibilities</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{data.myTeam.responsibilities}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Active Initiatives */}
          {data.activeInitiatives.length > 0 && (
            <section>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                Active Initiatives
              </h2>
              <div className="space-y-3">
                {data.activeInitiatives.map((init) => (
                  <div
                    key={init.id}
                    className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:border-gray-300 transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-2 h-2 bg-green-400 rounded-full" />
                      <span className="text-[10px] font-bold uppercase tracking-widest text-green-600">
                        {init.status}
                      </span>
                    </div>
                    <h3 className="font-bold text-base mb-2">{init.title}</h3>
                    <p className="text-sm text-gray-600 leading-relaxed">{init.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Engineering Constraints */}
          {data.engineeringConstraints.length > 0 && (
            <section>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                Engineering Constraints
              </h2>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700 mb-3">
                  Rules every engineer must follow
                </p>
                <ul className="space-y-3">
                  {data.engineeringConstraints.map((c, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-amber-900">
                      <span className="shrink-0 mt-0.5 text-amber-500 font-bold">→</span>
                      <span className="leading-relaxed">{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Quick Actions + Tabs */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <section>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">Engineering Workspace</h2>
            <div className="space-y-3">
              <Link
                href="/journey/workspace"
                className="flex items-center justify-between w-full bg-[#266DF0] text-white rounded-xl px-5 py-4 font-mono font-bold text-xs uppercase tracking-wider hover:bg-blue-600 transition-colors shadow-xs"
              >
                <span>View Active Assignment</span>
                <span>→</span>
              </Link>
              <Link
                href="/journey/company/product"
                className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-5 py-4 font-medium text-sm hover:border-gray-300 transition-colors shadow-sm"
              >
                <span>Product Overview</span>
                <span className="text-gray-400">→</span>
              </Link>
              <Link
                href="/journey/company/architecture"
                className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-5 py-4 font-medium text-sm hover:border-gray-300 transition-colors shadow-sm"
              >
                <span>Architecture View</span>
                <span className="text-gray-400">→</span>
              </Link>
              <Link
                href="/journey/company/team"
                className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-5 py-4 font-medium text-sm hover:border-gray-300 transition-colors shadow-sm"
              >
                <span>Team Overview</span>
                <span className="text-gray-400">→</span>
              </Link>
            </div>
          </section>

          {/* Engineering Culture Tabs */}
          <section>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
              Company Context
            </h2>
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="flex border-b border-gray-100">
                {(["overview", "culture", "history"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-colors ${
                      activeTab === tab
                        ? "text-black border-b-2 border-black -mb-px"
                        : "text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="p-5 text-sm text-gray-700 leading-relaxed">
                {activeTab === "overview" && (
                  <p>{data.description}</p>
                )}
                {activeTab === "culture" && (
                  <div className="space-y-4">
                    {data.engineeringCulture && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">
                          Engineering Culture
                        </p>
                        <p>{data.engineeringCulture}</p>
                      </div>
                    )}
                    {data.technicalPhilosophy && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">
                          Technical Philosophy
                        </p>
                        <p>{data.technicalPhilosophy}</p>
                      </div>
                    )}
                  </div>
                )}
                {activeTab === "history" && (
                  <div className="space-y-4">
                    {data.history.length === 0 ? (
                      <p className="text-gray-400">No history recorded yet.</p>
                    ) : (
                      data.history.map((h, i) => (
                        <div key={i} className="border-l-2 border-gray-200 pl-3">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                              {h.eventDate}
                            </span>
                          </div>
                          <p className="font-bold text-xs mb-1">{h.title}</p>
                          <p className="text-xs text-gray-600 leading-relaxed">{h.description}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
