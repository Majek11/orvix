"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

interface IncidentScenario {
  id: string;
  companyId: string;
  productId: string;
  title: string;
  incidentType: string;
  severity: "SEV_1" | "SEV_2" | "SEV_3";
  symptoms: string;
  impact: string;
  permanentFixAssignmentId?: string;
  learningObjectives?: string;
}

interface UserIncident {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  status: "CREATED" | "INVESTIGATING" | "IDENTIFIED" | "MITIGATING" | "RESOLVED" | "POSTMORTEM";
  severity: "SEV_1" | "SEV_2" | "SEV_3";
  symptoms: string;
  impact: string;
  resolvedAt?: string;
  createdAt: string;
}

export default function IncidentsPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<IncidentScenario[]>([]);
  const [myIncidents, setMyIncidents] = useState<UserIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingScenarioId, setStartingScenarioId] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [scenariosData, userIncidentsData] = await Promise.all([
          fetchWithAuth("/incidents/scenarios"),
          fetchWithAuth("/incidents"),
        ]);
        setScenarios(scenariosData || []);
        setMyIncidents(userIncidentsData || []);
      } catch (err) {
        console.error("Failed to load incident data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleStartIncident = async (scenarioId: string) => {
    setStartingScenarioId(scenarioId);
    try {
      const incident = await fetchWithAuth(`/incidents/start/${scenarioId}`, {
        method: "POST",
      });
      router.push(`/incidents/${incident.id}`);
    } catch (err) {
      console.error("Failed to start incident:", err);
      setStartingScenarioId(null);
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "SEV_1":
        return "bg-red-500/10 text-red-600 border-red-500/20";
      case "SEV_2":
        return "bg-amber-500/10 text-amber-600 border-amber-500/20";
      default:
        return "bg-blue-500/10 text-blue-600 border-blue-500/20";
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "RESOLVED":
      case "POSTMORTEM":
        return "bg-emerald-500/10 text-emerald-600 border-emerald-500/20";
      case "MITIGATING":
        return "bg-purple-500/10 text-purple-600 border-purple-500/20";
      case "INVESTIGATING":
        return "bg-amber-500/10 text-amber-600 border-amber-500/20";
      default:
        return "bg-gray-500/10 text-gray-600 border-gray-500/20";
    }
  };

  if (loading) {
    return (
      <div className="flex-1 bg-[#FAFAFA] flex items-center justify-center p-8">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">
          Loading Reliability Center...
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#FAFAFA] text-black">
      {/* Header Banner */}
      <div className="border-b border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
                Reliability & Production Engineering
              </p>
              <div className="flex items-center space-x-3 mb-2">
                <span className="px-2.5 py-1 text-[10px] font-mono font-extrabold uppercase tracking-widest bg-red-600 text-white rounded shadow-xs">
                  LIVE SIMULATION
                </span>
                <span className="text-xs font-mono text-gray-400">
                  // Reliability Engineering
                </span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
                Production Incident Simulations
              </h1>
              <p className="text-sm text-gray-500 mt-1 max-w-2xl leading-relaxed">
                Experience realistic outages, elevated error rates, and system regressions. Investigate observability metrics, logs, and deployment timelines to diagnose root causes and restore service.
              </p>
            </div>
            <div className="flex items-center space-x-6 text-xs text-gray-500 border-l border-gray-100 pl-6 hidden lg:flex">
              <div>
                <div className="font-bold text-gray-900 text-lg">{scenarios.length}</div>
                <div className="text-[10px] uppercase tracking-wider text-gray-400">Available Scenarios</div>
              </div>
              <div>
                <div className="font-bold text-gray-900 text-lg">
                  {myIncidents.filter(i => i.status === "RESOLVED" || i.status === "POSTMORTEM").length}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-gray-400">Resolved Incidents</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10 space-y-12">
        {/* Active / Ongoing Incidents */}
        {myIncidents.filter(i => i.status !== "RESOLVED" && i.status !== "POSTMORTEM").length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
              <h2 className="text-xs font-bold tracking-widest uppercase text-red-600">
                Active Incident Investigations
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {myIncidents
                .filter(i => i.status !== "RESOLVED" && i.status !== "POSTMORTEM")
                .map(inc => (
                  <div
                    key={inc.id}
                    className="p-6 bg-white border border-red-200 rounded-xl shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center space-x-3">
                        <span className={`px-2.5 py-0.5 text-[10px] font-bold tracking-wider rounded-md border ${getSeverityBadge(inc.severity)}`}>
                          {inc.severity.replace("_", "-")}
                        </span>
                        <span className={`px-2.5 py-0.5 text-[10px] font-bold tracking-wider rounded-md border ${getStatusBadge(inc.status)}`}>
                          {inc.status}
                        </span>
                        <span className="text-xs text-gray-400 font-mono">
                          Started: {new Date(inc.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900">{inc.scenarioTitle}</h3>
                      <p className="text-xs text-gray-600 line-clamp-2">{inc.symptoms}</p>
                    </div>
                    <Link
                      href={`/incidents/${inc.id}`}
                      className="inline-flex items-center justify-center px-5 py-3 bg-red-600 text-white rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-red-700 transition-colors shadow-sm shrink-0"
                    >
                      Open Command Center →
                    </Link>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* Incident Scenarios Catalog */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400">
                Production Outage Scenarios
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Select an incident to launch a deterministic observability environment.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {scenarios.map(scenario => {
              const activeInc = myIncidents.find(i => i.scenarioId === scenario.id);
              const isResolved = activeInc?.status === "RESOLVED" || activeInc?.status === "POSTMORTEM";

              return (
                <div
                  key={scenario.id}
                  className="bg-white border border-gray-200 rounded-xl p-6 flex flex-col justify-between hover:border-gray-300 transition-all shadow-sm"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className={`px-2.5 py-0.5 text-[10px] font-bold tracking-wider rounded-md border ${getSeverityBadge(scenario.severity)}`}>
                        {scenario.severity.replace("_", "-")}
                      </span>
                      <span className="text-[10px] font-mono font-semibold uppercase text-gray-400 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                        {scenario.incidentType.replace("_", " ")}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-gray-900 leading-snug">{scenario.title}</h3>
                      <p className="text-xs text-gray-500 mt-2 line-clamp-3">{scenario.symptoms}</p>
                    </div>

                    <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 text-[11px] text-gray-600 space-y-1">
                      <div className="font-semibold text-gray-700 text-[10px] uppercase tracking-wider">Production Impact</div>
                      <div className="line-clamp-2">{scenario.impact}</div>
                    </div>
                  </div>

                  <div className="pt-6 mt-6 border-t border-gray-100 flex items-center justify-between">
                    {isResolved ? (
                      <Link
                        href={`/incidents/${activeInc.id}`}
                        className="w-full py-2.5 text-center text-emerald-700 bg-emerald-50 rounded-lg text-xs font-bold uppercase tracking-wider border border-emerald-200 hover:bg-emerald-100 transition-colors"
                      >
                        ✓ Incident Resolved & Postmortem
                      </Link>
                    ) : (
                      <button
                        onClick={() => handleStartIncident(scenario.id)}
                        disabled={startingScenarioId === scenario.id}
                        className="w-full py-2.5 text-center bg-black text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors disabled:opacity-50"
                      >
                        {startingScenarioId === scenario.id ? "Launching Environment..." : activeInc ? "Resume Command Center" : "Respond to Incident"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Resolved Incident Archive */}
        {myIncidents.filter(i => i.status === "RESOLVED" || i.status === "POSTMORTEM").length > 0 && (
          <section className="space-y-4 pt-6 border-t border-gray-200">
            <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400">
              Resolved Incident History & Postmortems
            </h2>
            <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
              {myIncidents
                .filter(i => i.status === "RESOLVED" || i.status === "POSTMORTEM")
                .map(inc => (
                  <div key={inc.id} className="p-5 flex items-center justify-between hover:bg-gray-50 transition-colors">
                    <div className="flex items-center space-x-4">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${getStatusBadge(inc.status)}`}>
                        {inc.status}
                      </span>
                      <div>
                        <div className="font-bold text-sm text-gray-900">{inc.scenarioTitle}</div>
                        <div className="text-xs text-gray-400 font-mono">
                          Resolved: {inc.resolvedAt ? new Date(inc.resolvedAt).toLocaleDateString() : "Completed"}
                        </div>
                      </div>
                    </div>
                    <Link
                      href={`/incidents/${inc.id}`}
                      className="text-xs font-bold text-black hover:underline uppercase tracking-wider"
                    >
                      View Postmortem →
                    </Link>
                  </div>
                ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
