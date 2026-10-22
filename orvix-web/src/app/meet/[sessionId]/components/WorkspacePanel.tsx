"use client";

import { useEffect, useState, useRef, useCallback, MutableRefObject } from "react";
import {
  SessionWorkspaceResponse,
  PrivateNoteResponse,
  fetchSessionWorkspace,
  updateSharedNotes,
  updateNextSteps,
  addDiscussionPoint,
  deleteDiscussionPoint,
  addTechnicalDecision,
  deleteTechnicalDecision,
  addActionItem,
  updateActionItem,
  deleteActionItem,
  fetchPrivateMentorNotes,
  updatePrivateMentorNotes,
} from "@/lib/meetApi";

interface WorkspacePanelProps {
  sessionId: string;
  isMentor: boolean;
  onClose: () => void;
  onNotifyPeerWorkspaceUpdate: () => void;
  /** Parent stores loadWorkspaceData here so a WORKSPACE_UPDATED data-channel event can trigger a refresh. */
  refreshRef?: MutableRefObject<(() => void) | null>;
}

export default function WorkspacePanel({
  sessionId,
  isMentor,
  onClose,
  onNotifyPeerWorkspaceUpdate,
  refreshRef,
}: WorkspacePanelProps) {
  const [workspace, setWorkspace] = useState<SessionWorkspaceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Local draft states for text areas
  const [sharedNotesDraft, setSharedNotesDraft] = useState("");
  const [nextStepsDraft, setNextStepsDraft] = useState("");
  const [saveStatus, setSaveStatus] = useState<"IDLE" | "SAVING" | "SAVED" | "ERROR">("IDLE");

  // Private notes state (Mentor only)
  const [privateNotesDraft, setPrivateNotesDraft] = useState("");
  const [privateNotesSaveStatus, setPrivateNotesSaveStatus] = useState<"IDLE" | "SAVING" | "SAVED" | "ERROR">("IDLE");

  // Form states for adding items
  const [newDiscussionContent, setNewDiscussionContent] = useState("");
  const [newDecisionTitle, setNewDecisionTitle] = useState("");
  const [newDecisionDesc, setNewDecisionDesc] = useState("");
  const [newActionTitle, setNewActionTitle] = useState("");
  const [newActionDesc, setNewActionDesc] = useState("");
  const [newActionAssignee, setNewActionAssignee] = useState<string>("");

  // Sub-tab selection: "SHARED" | "DECISIONS" | "ACTIONS" | "PRIVATE"
  const [activeTab, setActiveTab] = useState<"SHARED" | "DECISIONS" | "ACTIONS" | "PRIVATE">("SHARED");

  const notesTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nextStepsTimerRef = useRef<NodeJS.Timeout | null>(null);
  const privateNotesTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ── Load workspace ──────────────────────────────────────────────────────────
  // The first load shows the skeleton (loading starts true); peer-triggered refreshes update in place.
  const loadWorkspaceData = useCallback(() => {
    return fetchSessionWorkspace(sessionId)
      .then((data) => {
        setWorkspace(data);
        setSharedNotesDraft(data.sharedNotes || "");
        setNextStepsDraft(data.nextSteps || "");
        setError(null);
      })
      .catch((err) => {
        console.error("[WorkspacePanel] Failed to fetch workspace:", err);
        setError("Failed to load workspace data.");
      })
      .finally(() => setLoading(false));
  }, [sessionId]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Register loadWorkspaceData in the parent-supplied ref so peers can trigger a refresh
  useEffect(() => {
    if (refreshRef) refreshRef.current = loadWorkspaceData;
    return () => { if (refreshRef) refreshRef.current = null; };
  }, [refreshRef, loadWorkspaceData]);

  // ── Load private notes (Mentor only) ────────────────────────────────────────
  useEffect(() => {
    if (!isMentor) return;
    fetchPrivateMentorNotes(sessionId)
      .then((res: PrivateNoteResponse) => {
        setPrivateNotesDraft(res.notes || "");
      })
      .catch((err) => {
        console.warn("[WorkspacePanel] Private notes forbidden or failed:", err);
      });
  }, [sessionId, isMentor]);

  // ── Shared Notes Debounced Autosave ─────────────────────────────────────────
  const handleSharedNotesChange = (val: string) => {
    setSharedNotesDraft(val);
    setSaveStatus("SAVING");
    if (notesTimerRef.current) clearTimeout(notesTimerRef.current);
    notesTimerRef.current = setTimeout(async () => {
      try {
        const updated = await updateSharedNotes(sessionId, val);
        setWorkspace(updated);
        setSaveStatus("SAVED");
        onNotifyPeerWorkspaceUpdate();
        setTimeout(() => setSaveStatus("IDLE"), 2500);
      } catch {
        setSaveStatus("ERROR");
      }
    }, 800);
  };

  // ── Next Steps Debounced Autosave ───────────────────────────────────────────
  const handleNextStepsChange = (val: string) => {
    setNextStepsDraft(val);
    setSaveStatus("SAVING");
    if (nextStepsTimerRef.current) clearTimeout(nextStepsTimerRef.current);
    nextStepsTimerRef.current = setTimeout(async () => {
      try {
        const updated = await updateNextSteps(sessionId, val);
        setWorkspace(updated);
        setSaveStatus("SAVED");
        onNotifyPeerWorkspaceUpdate();
        setTimeout(() => setSaveStatus("IDLE"), 2500);
      } catch {
        setSaveStatus("ERROR");
      }
    }, 800);
  };

  // ── Private Mentor Notes Autosave ───────────────────────────────────────────
  const handlePrivateNotesChange = (val: string) => {
    setPrivateNotesDraft(val);
    setPrivateNotesSaveStatus("SAVING");
    if (privateNotesTimerRef.current) clearTimeout(privateNotesTimerRef.current);
    privateNotesTimerRef.current = setTimeout(async () => {
      try {
        await updatePrivateMentorNotes(sessionId, val);
        setPrivateNotesSaveStatus("SAVED");
        setTimeout(() => setPrivateNotesSaveStatus("IDLE"), 2500);
      } catch {
        setPrivateNotesSaveStatus("ERROR");
      }
    }, 800);
  };

  // ── Discussion Points Handlers ──────────────────────────────────────────────
  const handleAddDiscussion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiscussionContent.trim()) return;
    try {
      const updated = await addDiscussionPoint(sessionId, newDiscussionContent.trim());
      setWorkspace(updated);
      setNewDiscussionContent("");
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to add discussion point:", err);
    }
  };

  const handleDeleteDiscussion = async (id: string) => {
    try {
      const updated = await deleteDiscussionPoint(sessionId, id);
      setWorkspace(updated);
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to delete discussion point:", err);
    }
  };

  // ── Technical Decisions Handlers ────────────────────────────────────────────
  const handleAddDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDecisionTitle.trim()) return;
    try {
      const updated = await addTechnicalDecision(sessionId, newDecisionTitle.trim(), newDecisionDesc.trim());
      setWorkspace(updated);
      setNewDecisionTitle("");
      setNewDecisionDesc("");
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to add technical decision:", err);
    }
  };

  const handleDeleteDecision = async (id: string) => {
    try {
      const updated = await deleteTechnicalDecision(sessionId, id);
      setWorkspace(updated);
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to delete decision:", err);
    }
  };

  // ── Action Items Handlers ───────────────────────────────────────────────────
  const handleAddActionItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActionTitle.trim()) return;
    try {
      const assignee = newActionAssignee ? newActionAssignee : undefined;
      const updated = await addActionItem(sessionId, newActionTitle.trim(), newActionDesc.trim(), assignee);
      setWorkspace(updated);
      setNewActionTitle("");
      setNewActionDesc("");
      setNewActionAssignee("");
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to add action item:", err);
    }
  };

  const handleToggleActionStatus = async (item: { id: string; status: string }) => {
    try {
      const newStatus = item.status === "COMPLETED" ? "OPEN" : "COMPLETED";
      const updated = await updateActionItem(sessionId, item.id, { status: newStatus });
      setWorkspace(updated);
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to update action item:", err);
    }
  };

  const handleDeleteActionItem = async (id: string) => {
    try {
      const updated = await deleteActionItem(sessionId, id);
      setWorkspace(updated);
      onNotifyPeerWorkspaceUpdate();
    } catch (err) {
      console.error("[WorkspacePanel] Failed to delete action item:", err);
    }
  };

  return (
    <aside className="w-80 sm:w-96 border-l border-gray-800 bg-gray-900/95 backdrop-blur-md flex flex-col h-full z-30 shadow-2xl font-sans">
      {/* Header */}
      <header className="p-4 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="text-sm font-black tracking-wider text-white uppercase font-mono">
            Collaborative Workspace
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {saveStatus === "SAVING" && (
            <span className="text-[10px] text-amber-400 font-mono animate-pulse">Saving…</span>
          )}
          {saveStatus === "SAVED" && (
            <span className="text-[10px] text-emerald-400 font-mono">✓ Saved</span>
          )}
          {saveStatus === "ERROR" && (
            <span className="text-[10px] text-red-400 font-mono">Save error</span>
          )}
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white flex items-center justify-center text-xs transition"
          >
            ✕
          </button>
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex items-center border-b border-gray-800 bg-gray-950/60 p-1 text-xs font-mono">
        <button
          onClick={() => setActiveTab("SHARED")}
          className={`flex-1 py-2 text-center font-bold rounded-lg transition-all ${
            activeTab === "SHARED"
              ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          Notes & Points
        </button>
        <button
          onClick={() => setActiveTab("DECISIONS")}
          className={`flex-1 py-2 text-center font-bold rounded-lg transition-all ${
            activeTab === "DECISIONS"
              ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          Decisions ({workspace?.technicalDecisions.length || 0})
        </button>
        <button
          onClick={() => setActiveTab("ACTIONS")}
          className={`flex-1 py-2 text-center font-bold rounded-lg transition-all ${
            activeTab === "ACTIONS"
              ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          Actions ({workspace?.actionItems.length || 0})
        </button>
        {isMentor && (
          <button
            onClick={() => setActiveTab("PRIVATE")}
            className={`py-2 px-2 text-center font-bold rounded-lg transition-all ${
              activeTab === "PRIVATE"
                ? "bg-amber-600/30 text-amber-300 border border-amber-500/40"
                : "text-amber-400/70 hover:text-amber-300"
            }`}
            title="Private Mentor Notes"
          >
            🔒 Notes
          </button>
        )}
      </nav>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs font-mono animate-pulse">
            Loading session workspace…
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-mono">
            {error}
          </div>
        ) : (
          <>
            {/* TAB 1: SHARED NOTES & DISCUSSION POINTS */}
            {activeTab === "SHARED" && (
              <div className="space-y-6">
                {/* Shared Notes */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <span>📝</span> Shared Session Notes
                  </label>
                  <textarea
                    value={sharedNotesDraft}
                    onChange={(e) => handleSharedNotesChange(e.target.value)}
                    placeholder="Capture shared technical observations, architecture details, trade-offs discussed..."
                    className="w-full h-36 bg-gray-950 border border-gray-800 rounded-xl p-3 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none resize-none font-mono placeholder:text-gray-600"
                  />
                </div>

                {/* Discussion Points */}
                <div className="space-y-3 pt-2 border-t border-gray-800">
                  <h3 className="text-[11px] font-bold text-gray-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <span>💬</span> Key Discussion Points
                  </h3>

                  {workspace?.discussionPoints.length === 0 ? (
                    <p className="text-xs text-gray-500 font-mono italic">No discussion points added yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {workspace?.discussionPoints.map((dp) => (
                        <li key={dp.id} className="p-2.5 rounded-xl bg-gray-950 border border-gray-800 flex items-start justify-between gap-2 group">
                          <div className="space-y-1 flex-1">
                            <p className="text-xs text-gray-200 leading-relaxed font-mono">{dp.content}</p>
                            <span className="text-[10px] text-gray-500 font-mono block">By {dp.createdByName}</span>
                          </div>
                          <button
                            onClick={() => handleDeleteDiscussion(dp.id)}
                            className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 text-xs transition"
                          >
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={handleAddDiscussion} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newDiscussionContent}
                      onChange={(e) => setNewDiscussionContent(e.target.value)}
                      placeholder="Add discussion point..."
                      className="flex-1 bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none font-mono placeholder:text-gray-600"
                    />
                    <button
                      type="submit"
                      disabled={!newDiscussionContent.trim()}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs font-mono transition disabled:opacity-40"
                    >
                      + Add
                    </button>
                  </form>
                </div>

                {/* Next Steps */}
                <div className="space-y-2 pt-2 border-t border-gray-800">
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <span>🎯</span> Summary & Next Steps
                  </label>
                  <textarea
                    value={nextStepsDraft}
                    onChange={(e) => handleNextStepsChange(e.target.value)}
                    placeholder="Summarize conclusion, expected revisions, and upcoming mentorship targets..."
                    className="w-full h-24 bg-gray-950 border border-gray-800 rounded-xl p-3 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none resize-none font-mono placeholder:text-gray-600"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: TECHNICAL DECISIONS */}
            {activeTab === "DECISIONS" && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider">
                    📐 Recorded Technical Decisions
                  </h3>
                  <p className="text-[11px] text-gray-400 font-mono">
                    Document durable architectural decisions agreed upon during the review.
                  </p>
                </div>

                {workspace?.technicalDecisions.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-gray-950 border border-gray-800 text-xs text-gray-500 font-mono">
                    No technical decisions recorded yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {workspace?.technicalDecisions.map((td) => (
                      <div key={td.id} className="p-3 rounded-xl bg-gray-950 border border-gray-800 space-y-1.5 relative group">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-indigo-300 font-mono">{td.title}</h4>
                          <button
                            onClick={() => handleDeleteDecision(td.id)}
                            className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 text-xs transition"
                          >
                            ✕
                          </button>
                        </div>
                        {td.description && (
                          <p className="text-xs text-gray-300 leading-relaxed font-mono whitespace-pre-wrap">
                            {td.description}
                          </p>
                        )}
                        <span className="text-[10px] text-gray-500 font-mono block">
                          Recorded by {td.createdByName}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddDecision} className="space-y-2 p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <h4 className="text-[11px] font-bold text-gray-300 font-mono uppercase">+ Record Decision</h4>
                  <input
                    type="text"
                    value={newDecisionTitle}
                    onChange={(e) => setNewDecisionTitle(e.target.value)}
                    placeholder="Decision Title (e.g. Retry Backoff Strategy)"
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none font-mono"
                  />
                  <textarea
                    value={newDecisionDesc}
                    onChange={(e) => setNewDecisionDesc(e.target.value)}
                    placeholder="Description & trade-offs..."
                    className="w-full h-16 bg-gray-900 border border-gray-800 rounded-lg p-2.5 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none resize-none font-mono"
                  />
                  <button
                    type="submit"
                    disabled={!newDecisionTitle.trim()}
                    className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs font-mono transition disabled:opacity-40"
                  >
                    Record Technical Decision
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: ACTION ITEMS */}
            {activeTab === "ACTIONS" && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider">
                    ☑️ Session Action Items
                  </h3>
                  <p className="text-[11px] text-gray-400 font-mono">
                    Concrete engineering tasks to complete post-session.
                  </p>
                </div>

                {workspace?.actionItems.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-gray-950 border border-gray-800 text-xs text-gray-500 font-mono">
                    No action items created yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {workspace?.actionItems.map((item) => {
                      const isCompleted = item.status === "COMPLETED";
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl border flex items-start gap-3 group transition-all ${
                            isCompleted
                              ? "bg-gray-950/40 border-gray-800/60 opacity-60"
                              : "bg-gray-950 border-gray-800"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            onChange={() => handleToggleActionStatus(item)}
                            className="mt-0.5 w-4 h-4 rounded border-gray-700 bg-gray-900 text-indigo-600 focus:ring-0 cursor-pointer"
                          />
                          <div className="flex-1 space-y-1">
                            <span
                              className={`text-xs font-bold font-mono block ${
                                isCompleted ? "line-through text-gray-500" : "text-gray-200"
                              }`}
                            >
                              {item.title}
                            </span>
                            {item.description && (
                              <p className="text-[11px] text-gray-400 leading-relaxed font-mono">
                                {item.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 pt-1">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-mono">
                                Assignee: {item.assigneeName}
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteActionItem(item.id)}
                            className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 text-xs transition"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form onSubmit={handleAddActionItem} className="space-y-2 p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <h4 className="text-[11px] font-bold text-gray-300 font-mono uppercase">+ Add Action Item</h4>
                  <input
                    type="text"
                    value={newActionTitle}
                    onChange={(e) => setNewActionTitle(e.target.value)}
                    placeholder="Task Title (e.g. Add idempotency tests)"
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none font-mono"
                  />
                  <textarea
                    value={newActionDesc}
                    onChange={(e) => setNewActionDesc(e.target.value)}
                    placeholder="Details or acceptance criteria..."
                    className="w-full h-14 bg-gray-900 border border-gray-800 rounded-lg p-2 text-xs text-gray-200 focus:border-indigo-500 focus:outline-none resize-none font-mono"
                  />
                  <select
                    value={newActionAssignee}
                    onChange={(e) => setNewActionAssignee(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-xs text-gray-300 font-mono focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Assignee (Optional)</option>
                    {workspace?.engineerInfo && (
                      <option value={workspace.engineerInfo.userId}>
                        {workspace.engineerInfo.name} (Engineer)
                      </option>
                    )}
                    {workspace?.mentorInfo && (
                      <option value={workspace.mentorInfo.userId}>
                        {workspace.mentorInfo.name} (Mentor)
                      </option>
                    )}
                  </select>
                  <button
                    type="submit"
                    disabled={!newActionTitle.trim()}
                    className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs font-mono transition disabled:opacity-40"
                  >
                    Add Action Item
                  </button>
                </form>
              </div>
            )}

            {/* TAB 4: PRIVATE MENTOR NOTES (MENTOR ONLY) */}
            {activeTab === "PRIVATE" && isMentor && (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-amber-300 uppercase font-mono tracking-wider flex items-center gap-1.5">
                      <span>🔒</span> Private Mentor Notes
                    </h3>
                    {privateNotesSaveStatus === "SAVING" && (
                      <span className="text-[10px] text-amber-400 font-mono animate-pulse">Saving…</span>
                    )}
                    {privateNotesSaveStatus === "SAVED" && (
                      <span className="text-[10px] text-emerald-400 font-mono">✓ Saved</span>
                    )}
                  </div>
                  <p className="text-[11px] text-amber-200/70 font-mono leading-relaxed">
                    Confidential mentor observations. Engineers cannot view these notes.
                  </p>
                </div>

                <textarea
                  value={privateNotesDraft}
                  onChange={(e) => handlePrivateNotesChange(e.target.value)}
                  placeholder="Record private observations about engineer's technical depth, communication, areas for growth, and recommended next exercises..."
                  className="w-full h-64 bg-gray-950 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-100 focus:border-amber-500 focus:outline-none resize-none font-mono placeholder:text-amber-900/50"
                />
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
