"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";

interface IncidentEvidence {
  id: string;
  evidenceType: "METRICS" | "LOGS" | "DEPLOYMENT_HISTORY" | "DATABASE_INFO" | "PROVIDER_STATUS" | "TRACE";
  title: string;
  content: string;
  sortOrder: number;
}

interface IncidentHypothesis {
  id: string;
  statement: string;
  evidenceReference?: string;
  status: "PROPOSED" | "TESTING" | "VALIDATED" | "DISCARDED";
  createdAt: string;
}

interface IncidentNote {
  id: string;
  content: string;
  authorRole: string;
  createdAt: string;
}

interface IncidentPostmortem {
  id: string;
  summary: string;
  impactSummary: string;
  timelineSummary: string;
  rootCauseSummary: string;
  mitigationSummary: string;
  followUpActions?: string;
  createdAt: string;
}

interface IncidentDetail {
  id: string;
  scenarioId: string;
  companyId: string;
  productId?: string;
  status: "CREATED" | "INVESTIGATING" | "IDENTIFIED" | "MITIGATING" | "RESOLVED" | "POSTMORTEM";
  severity: "SEV_1" | "SEV_2" | "SEV_3";
  symptoms: string;
  impact: string;
  identifiedRootCause?: string;
  chosenMitigation?: string;
  resolvedAt?: string;
  createdAt: string;
  scenarioTitle: string;
  permanentFixAssignmentId?: string;
}

export default function IncidentCommandCenterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [evidenceList, setEvidenceList] = useState<IncidentEvidence[]>([]);
  const [hypotheses, setHypotheses] = useState<IncidentHypothesis[]>([]);
  const [notes, setNotes] = useState<IncidentNote[]>([]);
  const [postmortem, setPostmortem] = useState<IncidentPostmortem | null>(null);
  const [loading, setLoading] = useState(true);

  // UI Active State
  const [activeTab, setActiveTab] = useState<string>("METRICS");
  const [isSplitView, setIsSplitView] = useState(false);
  const [logQuery, setLogQuery] = useState("");
  
  // Forms
  const [newHypothesis, setNewHypothesis] = useState("");
  const [newNote, setNewNote] = useState("");
  const [mitigationInput, setMitigationInput] = useState("");
  const [rootCauseInput, setRootCauseInput] = useState("");
  const [mitigationReasoningInput, setMitigationReasoningInput] = useState("");

  // Postmortem Form
  const [pmSummary, setPmSummary] = useState("");
  const [pmImpact, setPmImpact] = useState("");
  const [pmTimeline, setPmTimeline] = useState("");
  const [pmRootCause, setPmRootCause] = useState("");
  const [pmMitigation, setPmMitigation] = useState("");
  const [pmFollowUp, setPmFollowUp] = useState("");

  // Auto-fill Postmortem from Investigation Evidence & Notes
  const handleAutoFillPostmortem = () => {
    if (!incident) return;
    setPmSummary(`Production outage on ${incident.scenarioTitle}. Symptoms: ${incident.symptoms}`);
    setPmImpact(incident.impact);
    
    const timelineStr = notes
      .map(n => `[${new Date(n.createdAt).toLocaleTimeString()}] ${n.content}`)
      .join("\n");
    setPmTimeline(timelineStr || `Started at ${new Date(incident.createdAt).toLocaleTimeString()}`);
    
    setPmRootCause(incident.identifiedRootCause || "Underlying resource constraint / timeout logic failure.");
    setPmMitigation(incident.chosenMitigation || "Immediate operational rollback & configuration update applied.");
    setPmFollowUp("Implement permanent unit tests, add SLA circuit breaker, and update thread pool monitoring alerts.");
  };

  // Mentor Chat
  const [mentorQuery, setMentorQuery] = useState("");
  const [mentorMessages, setMentorMessages] = useState<{ role: string; text: string }[]>([
    { role: "mentor", text: "I'm monitoring the production telemetry alongside you. What anomalies stand out in the logs or metrics?" }
  ]);
  const [askingMentor, setAskingMentor] = useState(false);

  useEffect(() => {
    async function loadIncidentWorkspace() {
      try {
        const incData: IncidentDetail = await fetchWithAuth(`/incidents/${id}`);
        setIncident(incData);

        const [evData, hypData, noteData] = await Promise.all([
          fetchWithAuth(`/incidents/${id}/evidence`),
          fetchWithAuth(`/incidents/${id}/hypotheses`),
          fetchWithAuth(`/incidents/${id}/notes`),
        ]);

        setEvidenceList(evData || []);
        setHypotheses(hypData || []);
        setNotes(noteData || []);

        if (evData && evData.length > 0) {
          setActiveTab(evData[0].evidenceType);
        }

        if (incData.status === "RESOLVED" || incData.status === "POSTMORTEM") {
          try {
            const pmData = await fetchWithAuth(`/incidents/${id}/postmortem`);
            setPostmortem(pmData);
          } catch {
            // Postmortem might not exist yet
          }
        }
      } catch (err) {
        console.error("Failed to load incident workspace:", err);
      } finally {
        setLoading(false);
      }
    }

    loadIncidentWorkspace();
  }, [id]);

  const handleAddHypothesis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHypothesis.trim()) return;
    try {
      const created = await fetchWithAuth(`/incidents/${id}/hypotheses`, {
        method: "POST",
        body: JSON.stringify({ statement: newHypothesis.trim() }),
      });
      setHypotheses([created, ...hypotheses]);
      setNewHypothesis("");
    } catch (err) {
      console.error("Failed to create hypothesis:", err);
    }
  };

  const handleUpdateHypothesisStatus = async (hypothesisId: string, status: string) => {
    try {
      const updated = await fetchWithAuth(`/incidents/hypotheses/${hypothesisId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setHypotheses(hypotheses.map(h => (h.id === hypothesisId ? updated : h)));
    } catch (err) {
      console.error("Failed to update hypothesis status:", err);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    try {
      const created = await fetchWithAuth(`/incidents/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ content: newNote.trim() }),
      });
      setNotes([created, ...notes]);
      setNewNote("");
    } catch (err) {
      console.error("Failed to add note:", err);
    }
  };

  const handleProposeMitigation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mitigationInput.trim()) return;
    try {
      const updated = await fetchWithAuth(`/incidents/${id}/mitigate`, {
        method: "POST",
        body: JSON.stringify({ mitigationAction: mitigationInput.trim() }),
      });
      setIncident(updated);
      setMitigationInput("");
    } catch (err) {
      console.error("Failed to propose mitigation:", err);
    }
  };

  const handleResolveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rootCauseInput.trim() || !mitigationReasoningInput.trim()) return;
    try {
      const updated = await fetchWithAuth(`/incidents/${id}/resolve`, {
        method: "POST",
        body: JSON.stringify({
          identifiedRootCause: rootCauseInput.trim(),
          chosenMitigation: mitigationReasoningInput.trim(),
        }),
      });
      setIncident(updated);
    } catch (err) {
      console.error("Failed to resolve incident:", err);
    }
  };

  const handleSubmitPostmortem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await fetchWithAuth(`/incidents/${id}/postmortem`, {
        method: "POST",
        body: JSON.stringify({
          summary: pmSummary,
          impactSummary: pmImpact,
          timelineSummary: pmTimeline,
          rootCauseSummary: pmRootCause,
          mitigationSummary: pmMitigation,
          followUpActions: pmFollowUp,
        }),
      });
      setIncident(updated);
      const pmData = await fetchWithAuth(`/incidents/${id}/postmortem`);
      setPostmortem(pmData);
    } catch (err) {
      console.error("Failed to submit postmortem:", err);
    }
  };

  const handleAskMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentorQuery.trim() || askingMentor) return;

    const userText = mentorQuery.trim();
    setMentorMessages(prev => [...prev, { role: "user", text: userText }]);
    setMentorQuery("");
    setAskingMentor(true);

    try {
      const response = await fetchWithAuth(`/mentor/ask`, {
        method: "POST",
        body: JSON.stringify({ prompt: userText }),
      });
      setMentorMessages(prev => [...prev, { role: "mentor", text: response.response }]);
    } catch (err) {
      console.error("Failed to get mentor response:", err);
      setMentorMessages(prev => [
        ...prev,
        { role: "mentor", text: "What specific log lines or performance graphs have you examined so far?" }
      ]);
    } finally {
      setAskingMentor(false);
    }
  };

  const getSeverityBadge = (severity?: string) => {
    switch (severity) {
      case "SEV_1":
        return "bg-red-500/10 text-red-600 border-red-500/30";
      case "SEV_2":
        return "bg-amber-500/10 text-amber-600 border-amber-500/30";
      default:
        return "bg-blue-500/10 text-blue-600 border-blue-500/30";
    }
  };

  if (loading || !incident) {
    return (
      <div className="flex-1 bg-[#FAFAFA] flex items-center justify-center p-8">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">
          Connecting to Incident Telemetry...
        </div>
      </div>
    );
  }

  const uniqueEvidenceTypes = Array.from(new Set(evidenceList.map(e => e.evidenceType)));
  const currentEvidence = evidenceList.find(e => e.evidenceType === activeTab);

  return (
    <div className="flex-1 bg-[#FAFAFA] text-black flex flex-col min-h-screen">
      {/* Incident Header & Live Banner */}
      <div className="border-b border-gray-200 bg-white sticky top-[65px] z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-3">
                <Link href="/incidents" className="text-xs font-bold text-gray-400 hover:text-black uppercase tracking-wider">
                  ← Incidents
                </Link>
                <span className="text-gray-300">|</span>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${getSeverityBadge(incident.severity)}`}>
                  {incident.severity.replace("_", "-")}
                </span>
                <span className="text-xs font-bold uppercase tracking-widest text-red-600 flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                  <span>{incident.status}</span>
                </span>
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-gray-900">
                {incident.scenarioTitle}
              </h1>
            </div>

            {/* Incident Lifecycle Stepper */}
            <div className="flex items-center space-x-2 text-[10px] font-bold tracking-wider uppercase">
              {["INVESTIGATING", "MITIGATING", "RESOLVED", "POSTMORTEM"].map((st, idx) => {
                const isCurrent = incident.status === st;
                const isPast =
                  (st === "INVESTIGATING" && incident.status !== "INVESTIGATING" && incident.status !== "CREATED") ||
                  (st === "MITIGATING" && (incident.status === "RESOLVED" || incident.status === "POSTMORTEM")) ||
                  (st === "RESOLVED" && incident.status === "POSTMORTEM");

                return (
                  <div key={st} className="flex items-center space-x-2">
                    <span
                      className={`px-3 py-1.5 rounded-lg border ${
                        isCurrent
                          ? "bg-black text-white border-black"
                          : isPast
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-gray-100 text-gray-400 border-gray-200"
                      }`}
                    >
                      {isPast ? `✓ ${st}` : st}
                    </span>
                    {idx < 3 && <span className="text-gray-300">→</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Command Center Grid */}
      <div className="max-w-7xl mx-auto px-6 py-8 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 w-full">
        {/* Left 8 Columns: Telemetry, Observability & Investigation */}
        <div className="lg:col-span-8 space-y-8">
          {/* Situation Overview */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-4">
            <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400">
              Production Symptoms & Impact
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-red-50/50 border border-red-100 rounded-lg space-y-1">
                <div className="text-[10px] font-bold tracking-wider uppercase text-red-700">Observed Symptoms</div>
                <div className="text-xs text-gray-800 leading-relaxed">{incident.symptoms}</div>
              </div>
              <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-lg space-y-1">
                <div className="text-[10px] font-bold tracking-wider uppercase text-amber-700">Business & Customer Impact</div>
                <div className="text-xs text-gray-800 leading-relaxed">{incident.impact}</div>
              </div>
            </div>
          </div>

          {/* Simulated Observability Explorer */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
            <div className="border-b border-gray-200 bg-gray-50/80 px-6 py-3 flex items-center justify-between">
              <div className="text-xs font-bold tracking-widest uppercase text-gray-500 flex items-center space-x-2">
                <span>Simulated Telemetry & Evidence Explorer</span>
              </div>
              <button
                onClick={() => setIsSplitView(!isSplitView)}
                className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded border transition-colors ${
                  isSplitView
                    ? "bg-black text-white border-black"
                    : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                }`}
              >
                {isSplitView ? "✓ Split Mode Active" : "⚡ Side-by-Side Split View"}
              </button>
            </div>

            {/* Evidence Sub-Tabs (if not split mode) */}
            {!isSplitView && (
              <div className="flex border-b border-gray-200 overflow-x-auto bg-white px-2">
                {uniqueEvidenceTypes.map(type => (
                  <button
                    key={type}
                    onClick={() => setActiveTab(type)}
                    className={`px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors ${
                      activeTab === type
                        ? "border-black text-black"
                        : "border-transparent text-gray-400 hover:text-gray-700"
                    }`}
                  >
                    {type.replace("_", " ")}
                  </button>
                ))}
              </div>
            )}

            {/* Evidence Viewer Body */}
            <div className="p-6">
              {isSplitView ? (
                /* Side-by-Side Split View: Metrics + Filterable Logs */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left Split: Metrics */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-gray-900 uppercase">Metrics Telemetry</div>
                    <div className="bg-slate-900 text-slate-100 font-mono text-[11px] p-4 rounded-lg leading-relaxed shadow-inner border border-slate-800 whitespace-pre-wrap h-80 overflow-y-auto">
                      {evidenceList.find(e => e.evidenceType === "METRICS")?.content || "No metrics telemetry found."}
                    </div>
                  </div>

                  {/* Right Split: Filterable Terminal Logs */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-gray-900 uppercase">Server Logs</div>
                      <input
                        type="text"
                        value={logQuery}
                        onChange={e => setLogQuery(e.target.value)}
                        placeholder="Filter logs by keyword/regex..."
                        className="bg-gray-100 border border-gray-300 rounded px-2 py-0.5 text-[10px] text-gray-900 focus:outline-none"
                      />
                    </div>
                    <div className="bg-[#1E1E1E] text-emerald-400 font-mono text-[11px] p-4 rounded-lg leading-relaxed shadow-inner border border-gray-800 whitespace-pre-wrap h-80 overflow-y-auto">
                      {(() => {
                        const rawLog = evidenceList.find(e => e.evidenceType === "LOGS")?.content || "";
                        if (!logQuery.trim()) return rawLog;
                        return rawLog
                          .split("\n")
                          .filter(line => line.toLowerCase().includes(logQuery.toLowerCase()))
                          .join("\n") || `No log lines matched filter: "${logQuery}"`;
                      })()}
                    </div>
                  </div>
                </div>
              ) : currentEvidence ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-gray-900">{currentEvidence.title}</h3>
                    {currentEvidence.evidenceType === "LOGS" && (
                      <input
                        type="text"
                        value={logQuery}
                        onChange={e => setLogQuery(e.target.value)}
                        placeholder="Filter logs..."
                        className="bg-gray-100 border border-gray-300 rounded px-2 py-1 text-xs text-gray-900 focus:outline-none"
                      />
                    )}
                  </div>

                  {currentEvidence.evidenceType === "LOGS" ? (
                    <div className="bg-[#1E1E1E] text-emerald-400 font-mono text-xs p-5 rounded-lg overflow-x-auto leading-relaxed shadow-inner border border-gray-800 whitespace-pre-wrap max-h-96 overflow-y-auto">
                      {logQuery.trim()
                        ? currentEvidence.content
                            .split("\n")
                            .filter(line => line.toLowerCase().includes(logQuery.toLowerCase()))
                            .join("\n") || `No log lines matched filter: "${logQuery}"`
                        : currentEvidence.content}
                    </div>
                  ) : currentEvidence.evidenceType === "METRICS" ? (
                    <div className="bg-slate-900 text-slate-100 font-mono text-xs p-5 rounded-lg leading-relaxed shadow-inner border border-slate-800 whitespace-pre-wrap">
                      {currentEvidence.content}
                    </div>
                  ) : (
                    <div className="bg-gray-50 text-gray-800 font-mono text-xs p-5 rounded-lg border border-gray-200 leading-relaxed whitespace-pre-wrap">
                      {currentEvidence.content}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-gray-400 font-mono">
                  Select a telemetry tab above to view evidence artifacts.
                </div>
              )}
            </div>
          </div>

          {/* Hypotheses Board */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400">
                  Formulated Hypotheses
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Record expected causes and test them against observability evidence.
                </p>
              </div>
            </div>

            {/* Create Hypothesis Form */}
            <form onSubmit={handleAddHypothesis} className="flex gap-2">
              <input
                type="text"
                value={newHypothesis}
                onChange={e => setNewHypothesis(e.target.value)}
                placeholder="e.g., Stripe API read timeout exhausts Tomcat worker threads..."
                className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 text-xs text-gray-900 focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                className="bg-black text-white px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors"
              >
                Add Hypothesis
              </button>
            </form>

            {/* List of Hypotheses */}
            <div className="space-y-3">
              {hypotheses.length === 0 ? (
                <div className="p-4 text-center text-xs text-gray-400 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                  No hypotheses recorded yet. Formulate your initial guess above.
                </div>
              ) : (
                hypotheses.map(hyp => (
                  <div key={hyp.id} className="p-4 bg-gray-50 border border-gray-200 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-gray-900">{hyp.statement}</div>
                      <div className="text-[10px] text-gray-400 font-mono">
                        Logged at: {new Date(hyp.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 shrink-0">
                      {["PROPOSED", "TESTING", "VALIDATED", "DISCARDED"].map(st => (
                        <button
                          key={st}
                          onClick={() => handleUpdateHypothesisStatus(hyp.id, st)}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded tracking-wider border transition-colors ${
                            hyp.status === st
                              ? st === "VALIDATED"
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : st === "DISCARDED"
                                ? "bg-red-600 text-white border-red-600"
                                : "bg-black text-white border-black"
                              : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Mitigation & Resolution Controls */}
          {incident.status !== "RESOLVED" && incident.status !== "POSTMORTEM" && (
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-xs space-y-6">
              <div>
                <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400">
                  Incident Action & Mitigation
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Propose immediate operational relief to restore customer SLA before working on the permanent fix.
                </p>
              </div>

              {/* Propose Mitigation */}
              <form onSubmit={handleProposeMitigation} className="space-y-3 p-4 bg-purple-50/50 border border-purple-100 rounded-lg">
                <div className="text-xs font-bold uppercase tracking-wider text-purple-900">
                  1. Immediate Operational Mitigation
                </div>
                <input
                  type="text"
                  value={mitigationInput}
                  onChange={e => setMitigationInput(e.target.value)}
                  placeholder="e.g., Rollback deployment v2.4.1 to restore provider timeout defaults"
                  className="w-full bg-white border border-purple-200 rounded-lg px-4 py-2.5 text-xs text-gray-900 focus:outline-none focus:border-purple-600"
                />
                <button
                  type="submit"
                  className="bg-purple-700 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-purple-800 transition-colors"
                >
                  Apply Operational Mitigation
                </button>
              </form>

              {/* Confirm Resolution */}
              <form onSubmit={handleResolveIncident} className="space-y-4 p-4 bg-emerald-50/50 border border-emerald-100 rounded-lg">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                  2. Confirm Root Cause & Resolve Outage
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                      Identified Root Cause
                    </label>
                    <textarea
                      value={rootCauseInput}
                      onChange={e => setRootCauseInput(e.target.value)}
                      rows={2}
                      placeholder="Detail why production failed..."
                      className="w-full bg-white border border-emerald-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                      Chosen Mitigation Rationale
                    </label>
                    <textarea
                      value={mitigationReasoningInput}
                      onChange={e => setMitigationReasoningInput(e.target.value)}
                      rows={2}
                      placeholder="Explain why this mitigation relieved impact..."
                      className="w-full bg-white border border-emerald-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="bg-emerald-700 text-white px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-emerald-800 transition-colors"
                >
                  Resolve Production Incident ✓
                </button>
              </form>
            </div>
          )}

          {/* Postmortem Editor / Viewer */}
          {(incident.status === "RESOLVED" || incident.status === "POSTMORTEM") && (
            <div className="bg-white border border-emerald-200 rounded-xl p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold tracking-widest uppercase text-emerald-700">
                    Incident Postmortem & Follow-up Engineering
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Synthesize lessons learned and connect to permanent GitHub code fixes.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  {!postmortem && (
                    <button
                      type="button"
                      onClick={handleAutoFillPostmortem}
                      className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold uppercase rounded border border-gray-300 transition-colors"
                    >
                      ✨ Auto-Fill from On-Call Notes
                    </button>
                  )}
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase rounded-full">
                    Service Restored
                  </span>
                </div>
              </div>

              {postmortem ? (
                <div className="space-y-4 text-xs">
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-2">
                    <div className="font-bold text-gray-900 uppercase text-[10px] tracking-wider">Executive Summary</div>
                    <p className="text-gray-700 leading-relaxed">{postmortem.summary}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-1">
                      <div className="font-bold text-gray-900 uppercase text-[10px] tracking-wider">Impact & Timeline</div>
                      <p className="text-gray-700">{postmortem.impactSummary}</p>
                      <p className="text-gray-500 text-[11px] mt-1">{postmortem.timelineSummary}</p>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-1">
                      <div className="font-bold text-gray-900 uppercase text-[10px] tracking-wider">Root Cause & Mitigation</div>
                      <p className="text-gray-700">{postmortem.rootCauseSummary}</p>
                      <p className="text-gray-500 text-[11px] mt-1">{postmortem.mitigationSummary}</p>
                    </div>
                  </div>

                  {incident.permanentFixAssignmentId && (
                    <div className="p-6 bg-black text-white rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                          Follow-Up Engineering Work
                        </div>
                        <div className="font-bold text-sm mt-1">
                          Implement Permanent Code Fix & Submit GitHub Pull Request
                        </div>
                      </div>
                      <Link
                        href={`/journey/workspace`}
                        className="px-5 py-3 bg-emerald-500 text-black font-extrabold text-xs uppercase tracking-wider rounded-lg hover:bg-emerald-400 transition-colors shadow-sm shrink-0"
                      >
                        Open Engineering Workspace →
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitPostmortem} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                        Executive Summary
                      </label>
                      <textarea
                        value={pmSummary}
                        onChange={e => setPmSummary(e.target.value)}
                        rows={2}
                        required
                        placeholder="What happened during this incident?"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                        Customer & System Impact
                      </label>
                      <textarea
                        value={pmImpact}
                        onChange={e => setPmImpact(e.target.value)}
                        rows={2}
                        required
                        placeholder="Who and what was impacted?"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                        Chronological Timeline
                      </label>
                      <textarea
                        value={pmTimeline}
                        onChange={e => setPmTimeline(e.target.value)}
                        rows={2}
                        required
                        placeholder="14:03 deployment, 14:07 latency increase..."
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                        Technical Root Cause
                      </label>
                      <textarea
                        value={pmRootCause}
                        onChange={e => setPmRootCause(e.target.value)}
                        rows={2}
                        required
                        placeholder="Why did the defect occur?"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                        Applied Mitigation
                      </label>
                      <textarea
                        value={pmMitigation}
                        onChange={e => setPmMitigation(e.target.value)}
                        rows={2}
                        required
                        placeholder="How was customer impact reduced?"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-600 mb-1">
                        Preventative Actions & Action Items
                      </label>
                      <textarea
                        value={pmFollowUp}
                        onChange={e => setPmFollowUp(e.target.value)}
                        rows={2}
                        placeholder="What architectural changes prevent recurrence?"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-black text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors shadow-sm"
                  >
                    Submit Postmortem & Record Engineering Evidence
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Right 4 Columns: On-Call Notes & Engineering Mentor */}
        <div className="lg:col-span-4 space-y-8">
          {/* Socratic Incident Mentor */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs flex flex-col h-[480px]">
            <div className="flex items-center space-x-2 pb-3 border-b border-gray-100">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <div className="font-extrabold text-xs uppercase tracking-wider text-gray-900">
                Engineering Mentor (Incident Context)
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {mentorMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-lg text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-black text-white ml-6"
                      : "bg-gray-100 text-gray-800 mr-4 border border-gray-200"
                  }`}
                >
                  <div className="text-[9px] font-bold uppercase tracking-wider opacity-60 mb-1">
                    {msg.role === "user" ? "You" : "Senior Mentor"}
                  </div>
                  {msg.text}
                </div>
              ))}
              {askingMentor && (
                <div className="text-[10px] font-mono text-gray-400 animate-pulse">
                  Senior Mentor is evaluating incident state...
                </div>
              )}
            </div>

            <form onSubmit={handleAskMentor} className="pt-3 border-t border-gray-100 flex gap-2">
              <input
                type="text"
                value={mentorQuery}
                onChange={e => setMentorQuery(e.target.value)}
                placeholder="Ask mentor about logs or metrics..."
                className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                disabled={askingMentor}
                className="bg-black text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                Ask
              </button>
            </form>
          </div>

          {/* On-Call Log Notes */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4">
            <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400">
              On-Call Investigation Log
            </h2>

            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                rows={2}
                placeholder="Log observation, trace ID, or decision..."
                className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-900 focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                className="w-full py-2 bg-gray-900 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-black transition-colors"
              >
                Post On-Call Note
              </button>
            </form>

            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {notes.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400">
                  No notes logged yet.
                </div>
              ) : (
                notes.map(note => (
                  <div key={note.id} className="p-3 bg-gray-50 rounded-lg border border-gray-100 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono">
                      <span>{note.authorRole}</span>
                      <span>{new Date(note.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-gray-800">{note.content}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
