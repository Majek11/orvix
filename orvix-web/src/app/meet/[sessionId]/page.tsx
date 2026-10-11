"use client";

import { use, useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  fetchMeetToken,
  endMeetSession,
  MeetTokenResponse,
  admitParticipantApi,
  rejectParticipantApi,
  muteParticipantApi,
  disableCameraApi,
  removeParticipantApi,
  lockMeetingApi,
  unlockMeetingApi,
  fetchMeetContext,
  MeetContextResponse,
} from "@/lib/meetApi";
import { TOPIC_LABELS } from "@/lib/mentorshipApi";
import { useLiveKitRoom } from "./hooks/useLiveKitRoom";
import { useMeetDataChannel } from "./hooks/useMeetDataChannel";
import { MeetingStep, LayoutMode, ConnectionQuality } from "./types";
import ChatPanel from "./components/ChatPanel";
import PeopleDrawer from "./components/PeopleDrawer";
import MeetToolbar from "./components/MeetToolbar";
import ReactionOverlay from "./components/ReactionOverlay";
import EngineeringPanel from "./components/EngineeringPanel";
import WorkspacePanel from "./components/WorkspacePanel";

export default function OrvixMeetPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);

  // ── Core session state ──────────────────────────────────────────────────────
  const [tokenData, setTokenData] = useState<MeetTokenResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<MeetingStep | "WAITING">("LOBBY");

  // ── Host governance state ───────────────────────────────────────────────────
  const [showEndConfirmModal, setShowEndConfirmModal] = useState(false);

  // ── Local media state ───────────────────────────────────────────────────────
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [micStatus, setMicStatus] = useState<"CONNECTED" | "DENIED" | "CHECKING">("CHECKING");
  const [cameraStatus, setCameraStatus] = useState<"CONNECTED" | "DENIED" | "CHECKING">("CHECKING");
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState("");
  const [selectedCamId, setSelectedCamId] = useState("");
  const [selectedSpeakerId, setSelectedSpeakerId] = useState("");

  // ── Meeting room UI state ───────────────────────────────────────────────────
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("GRID");
  const [pinnedParticipant, setPinnedParticipant] = useState<"LOCAL" | "REMOTE" | null>(null);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenSharerName, setScreenSharerName] = useState<string | null>(null);
  const [activeSpeaker, setActiveSpeaker] = useState<"LOCAL" | "REMOTE" | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>("EXCELLENT");
  const [connectionRtt, setConnectionRtt] = useState(38);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // ── Panel visibility state ──────────────────────────────────────────────────
  const [showPeoplePanel, setShowPeoplePanel] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showEngineeringPanel, setShowEngineeringPanel] = useState(false);
  const [showWorkspacePanel, setShowWorkspacePanel] = useState(false);
  const [showReactionBar, setShowReactionBar] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // ── Engineering context state ────────────────────────────────────────────────
  const [contextData, setContextData] = useState<MeetContextResponse | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);

  // ── Chat input (owned here so ChatPanel can be a controlled component) ──────
  const [chatInput, setChatInput] = useState("");

  // ── Refs ────────────────────────────────────────────────────────────────────
  const prejoinVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeLocalVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenShareVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const prevMessageCountRef = useRef(0);

  // ── Toast helper ─────────────────────────────────────────────────────────────
  // Uses the app-wide accessible sonner toaster (ARIA live region, dismissible, theme-aware)
  // instead of a hand-rolled absolutely-positioned div.
  const triggerToast = useCallback((msg: string) => {
    toast(msg);
  }, []);

  // ── LiveKit room connection ──────────────────────────────────────────────────
  const {
    room,
    localParticipant,
    remoteParticipants,
    connectionState,
    isConnected,
    remoteVideoRef,
    remoteAudioRef,
  } = useLiveKitRoom(
    tokenData?.serverUrl ?? null,
    tokenData?.token ?? null,
    step === "ACTIVE",
    localStreamRef.current
  );

  const isPartnerJoined = remoteParticipants.length > 0;

  // ── LiveKit data channel (chat / reactions / hand / host governance) ────────
  const {
    messages,
    sendMessage,
    floatingReactions,
    sendReaction,
    partnerHandRaised,
    handRaised,
    toggleHand,
    rateLimitExceeded,
    isMeetingLocked,
    wasAdmitted,
    wasRejected,
    hostMuted,
    hostCameraDisabled,
    wasRemoved,
    isMeetingEnded,
    publishHostEvent,
    clearHostMute,
    clearHostCameraDisable,
    onWorkspaceUpdatedRef,
  } = useMeetDataChannel(
    room,
    tokenData?.participantName ?? "",
    tokenData?.participantRole ?? "",
    tokenData?.otherParticipantName ?? "",
    triggerToast,
    showChat
  );

  // ── Unread chat badge ────────────────────────────────────────────────────────
  useEffect(() => {
    if (showChat) {
      setUnreadCount(0);
      prevMessageCountRef.current = messages.length;
      return;
    }
    if (messages.length > prevMessageCountRef.current) {
      setUnreadCount((c) => c + (messages.length - prevMessageCountRef.current));
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length, showChat]);

  // ── Partner join toast (from real LiveKit presence) ──────────────────────────
  useEffect(() => {
    if (isPartnerJoined && step === "ACTIVE") {
      triggerToast(
        `${tokenData?.otherParticipantName ?? "Participant"} joined the meeting.`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPartnerJoined]);

  // ── Connection quality from LiveKit state ─────────────────────────────────────
  useEffect(() => {
    if (connectionState === "RECONNECTING") setConnectionQuality("RECONNECTING");
    else if (connectionState === "CONNECTED") setConnectionQuality("EXCELLENT");
  }, [connectionState]);

  // ── 1. Fetch token & Engineering Context ──────────────────────────────────────
  useEffect(() => {
    fetchMeetToken(sessionId)
      .then((data) => setTokenData(data))
      .catch((err: unknown) =>
        setError(
          err instanceof Error ? err.message : "Unable to join Orvix Meet session."
        )
      )
      .finally(() => setLoading(false));

    setContextLoading(true);
    fetchMeetContext(sessionId)
      .then((data) => {
        setContextData(data);
        setContextError(null);
      })
      .catch((err: unknown) => {
        console.warn("[OrvixMeet] Failed to load engineering context:", err);
        setContextError("Engineering context unavailable.");
      })
      .finally(() => setContextLoading(false));
  }, [sessionId]);

  // ── 2. Enumerate devices ─────────────────────────────────────────────────────
  const refreshDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const aIn = devices.filter((d) => d.kind === "audioinput");
      const vIn = devices.filter((d) => d.kind === "videoinput");
      const aOut = devices.filter((d) => d.kind === "audiooutput");
      setAudioInputs(aIn);
      setVideoInputs(vIn);
      setAudioOutputs(aOut);
      if (aIn.length > 0 && !selectedMicId) setSelectedMicId(aIn[0].deviceId);
      if (vIn.length > 0 && !selectedCamId) setSelectedCamId(vIn[0].deviceId);
      if (aOut.length > 0 && !selectedSpeakerId) setSelectedSpeakerId(aOut[0].deviceId);
    } catch (e) {
      console.warn("[Devices] Enumeration error:", e);
    }
  }, [selectedMicId, selectedCamId, selectedSpeakerId]);

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices?.addEventListener("devicechange", refreshDevices);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", refreshDevices);
  }, [refreshDevices]);

  // ── 3. Pre-join media init ───────────────────────────────────────────────────
  const setupAudioAnalyser = useCallback((stream: MediaStream) => {
    if (audioContextRef.current) return;
    const AudioCtx = window.AudioContext || (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    ctx.createMediaStreamSource(stream).connect(analyser);
    audioContextRef.current = ctx;
    analyserRef.current = analyser;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(data);
      const avg = data.reduce((s, v) => s + v, 0) / data.length;
      setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
      if (avg > 25) {
        setActiveSpeaker("LOCAL");
      } else {
        setActiveSpeaker((prev) => {
          if (prev === "LOCAL") {
            setTimeout(() => setActiveSpeaker((p) => (p === "LOCAL" ? null : p)), 2000);
          }
          return prev;
        });
      }
      requestAnimationFrame(tick);
    };
    tick();
  }, []);

  useEffect(() => {
    if (loading || !tokenData || step !== "LOBBY") return;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        setMicStatus("CONNECTED");
        setCameraStatus("CONNECTED");
        if (prejoinVideoRef.current) prejoinVideoRef.current.srcObject = stream;
        await refreshDevices();
        setupAudioAnalyser(stream);
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setDeviceError("Camera or Microphone permission was denied.");
          setMicStatus("DENIED");
          setCameraStatus("DENIED");
        } else {
          try {
            const audio = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
            localStreamRef.current = audio;
            setMicStatus("CONNECTED");
            setCameraStatus("DENIED");
            setIsCameraOff(true);
            setupAudioAnalyser(audio);
          } catch {
            setMicStatus("DENIED");
            setCameraStatus("DENIED");
            setDeviceError("No microphone or camera hardware detected.");
          }
        }
      }
    })();
  }, [loading, tokenData, step, refreshDevices, setupAudioAnalyser]);

  // ── 4. Attach local video when entering ACTIVE step ───────────────────────────
  useEffect(() => {
    if (step === "ACTIVE" && activeLocalVideoRef.current && localStreamRef.current) {
      activeLocalVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [step]);

  // ── 5. Meeting timer ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (step !== "ACTIVE") return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      // RTT simulation for display only (not remote behavior)
      const rtt = Math.floor(30 + Math.random() * 20);
      setConnectionRtt(rtt);
      if (rtt > 120) setConnectionQuality("POOR");
      else if (rtt > 70) setConnectionQuality("GOOD");
      else if (connectionState === "CONNECTED") setConnectionQuality("EXCELLENT");
    }, 1000);
    return () => clearInterval(id);
  }, [step, connectionState]);

  // ── Device switching ──────────────────────────────────────────────────────────
  const handleMicChange = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    if (!localStreamRef.current) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } });
      const newTrack = s.getAudioTracks()[0];
      const old = localStreamRef.current.getAudioTracks()[0];
      if (old) { localStreamRef.current.removeTrack(old); old.stop(); }
      localStreamRef.current.addTrack(newTrack);
      triggerToast("Microphone updated.");
    } catch (e) { console.warn("[Devices] Mic switch failed:", e); }
  };

  const handleCamChange = async (deviceId: string) => {
    setSelectedCamId(deviceId);
    if (!localStreamRef.current) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId } } });
      const newTrack = s.getVideoTracks()[0];
      const old = localStreamRef.current.getVideoTracks()[0];
      if (old) { localStreamRef.current.removeTrack(old); old.stop(); }
      localStreamRef.current.addTrack(newTrack);
      if (activeLocalVideoRef.current) activeLocalVideoRef.current.srcObject = localStreamRef.current;
      triggerToast("Camera updated.");
    } catch (e) { console.warn("[Devices] Camera switch failed:", e); }
  };

  const handleSpeakerChange = async (deviceId: string) => {
    setSelectedSpeakerId(deviceId);
    if (remoteVideoRef.current && "setSinkId" in remoteVideoRef.current) {
      try { await (remoteVideoRef.current as HTMLVideoElement & { setSinkId: (id: string) => Promise<void> }).setSinkId(deviceId); triggerToast("Speaker updated."); }
      catch (e) { console.warn("[Devices] setSinkId failed:", e); }
    }
  };

  // ── Screen sharing ────────────────────────────────────────────────────────────
  const handleStartScreenShare = async () => {
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = s;
      setIsScreenSharing(true);
      setScreenSharerName(tokenData?.participantName ?? "You");
      setLayoutMode("SCREEN_SHARE");
      if (screenShareVideoRef.current) screenShareVideoRef.current.srcObject = s;
      s.getVideoTracks()[0].onended = handleStopScreenShare;
      triggerToast("Screen sharing started.");
    } catch (e) { console.warn("[ScreenShare] Cancelled:", e); }
  };

  const handleStopScreenShare = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setIsScreenSharing(false);
    setScreenSharerName(null);
    setLayoutMode("GRID");
    triggerToast("Screen sharing stopped.");
  };

  // ── Fullscreen ────────────────────────────────────────────────────────────────
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(console.warn);
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(console.warn);
    }
  };

  // ── Media toggles ─────────────────────────────────────────────────────────────
  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = isMicMuted));
    setIsMicMuted((v) => !v);
  };

  const toggleCamera = () => {
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = isCameraOff));
    setIsCameraOff((v) => !v);
  };

  // ── Host Governance Reactions ────────────────────────────────────────────────
  useEffect(() => {
    if (hostMuted) {
      localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
      setIsMicMuted(true);
      clearHostMute();
    }
  }, [hostMuted, clearHostMute]);

  useEffect(() => {
    if (hostCameraDisabled) {
      localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = false));
      setIsCameraOff(true);
      clearHostCameraDisable();
    }
  }, [hostCameraDisabled, clearHostCameraDisable]);

  useEffect(() => {
    if (wasAdmitted && step === "WAITING") {
      setStep("ACTIVE");
      triggerToast("Admitted by host.");
    }
  }, [wasAdmitted, step, triggerToast]);

  useEffect(() => {
    if (wasRejected || wasRemoved || isMeetingEnded) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      setStep("ENDED");
    }
  }, [wasRejected, wasRemoved, isMeetingEnded]);

  // ── Host Actions ──────────────────────────────────────────────────────────────
  const handleToggleLockMeeting = async () => {
    const next = !isMeetingLocked;
    try {
      if (next) await lockMeetingApi(sessionId);
      else await unlockMeetingApi(sessionId);
      publishHostEvent({ type: "MEETING_LOCKED", payload: { locked: next } });
      triggerToast(next ? "🔒 Meeting locked" : "🔓 Meeting unlocked");
    } catch {
      triggerToast("Failed to change meeting lock state.");
    }
  };

  const handleAdmitParticipant = async (participantId: string) => {
    try {
      await admitParticipantApi(sessionId, participantId);
      publishHostEvent({ type: "PARTICIPANT_ADMITTED", payload: { targetId: participantId } });
      triggerToast("Participant admitted.");
    } catch {
      triggerToast("Failed to admit participant.");
    }
  };

  const handleRejectParticipant = async (participantId: string) => {
    try {
      await rejectParticipantApi(sessionId, participantId);
      publishHostEvent({ type: "PARTICIPANT_REJECTED", payload: { targetId: participantId } });
      triggerToast("Participant rejected.");
    } catch {
      triggerToast("Failed to reject participant.");
    }
  };

  const handleMuteParticipant = async (participantId: string) => {
    try {
      await muteParticipantApi(sessionId, participantId);
      publishHostEvent({ type: "PARTICIPANT_MUTED", payload: { targetId: participantId } });
      triggerToast("Mute command sent.");
    } catch {
      triggerToast("Failed to mute participant.");
    }
  };

  const handleDisableCamera = async (participantId: string) => {
    try {
      await disableCameraApi(sessionId, participantId);
      publishHostEvent({ type: "PARTICIPANT_CAMERA_DISABLED", payload: { targetId: participantId } });
      triggerToast("Disable camera command sent.");
    } catch {
      triggerToast("Failed to disable camera.");
    }
  };

  const handleRemoveParticipant = async (participantId: string) => {
    try {
      await removeParticipantApi(sessionId, participantId);
      publishHostEvent({ type: "PARTICIPANT_REMOVED", payload: { targetId: participantId } });
      triggerToast("Participant removed.");
    } catch {
      triggerToast("Failed to remove participant.");
    }
  };

  const handleEndForEveryone = async () => {
    setShowEndConfirmModal(false);
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    publishHostEvent({ type: "MEETING_ENDED", payload: {} });
    setStep("ENDED");
    if (tokenData) {
      try { await endMeetSession(tokenData.sessionId); } catch { /* ignored */ }
    }
  };

  // ── Workspace peer notification ──────────────────────────────────────────────
  const handleNotifyPeerWorkspaceUpdate = useCallback(() => {
    publishHostEvent({ type: "WORKSPACE_UPDATED", payload: {} });
  }, [publishHostEvent]);

  // ── Join / Leave / Rejoin ─────────────────────────────────────────────────────
  const handleJoin = () => {
    if (!tokenData?.isHost && (isMeetingLocked || !tokenData?.isOtherParticipantWaiting)) {
      setStep("WAITING");
    } else {
      setStep("ACTIVE");
    }
    if (tokenData?.isOtherParticipantWaiting) {
      triggerToast(`${tokenData.otherParticipantName} is already here.`);
    }
  };

  const handleLeave = async () => {
    if (tokenData?.isHost) {
      setShowEndConfirmModal(true);
      return;
    }
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    setStep("ENDED");
  };

  const handleRejoin = () => {
    if (wasRemoved || wasRejected || isMeetingEnded) return;
    setStep("LOBBY");
    setIsMicMuted(false);
    setIsCameraOff(false);
    setElapsedSeconds(0);
  };

  const formatTimer = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  // ─── LOADING ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-mono text-gray-400 uppercase tracking-widest animate-pulse">
          Authenticating Meeting Room…
        </p>
      </div>
    );
  }

  // ─── ERROR ────────────────────────────────────────────────────────────────────
  if (error || !tokenData) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 text-2xl font-mono font-bold">!</div>
        <div className="text-center max-w-md space-y-2">
          <h1 className="text-xl font-bold">Unable to Join Orvix Meet</h1>
          <p className="text-xs text-gray-400 leading-relaxed">{error}</p>
        </div>
        <Link href="/sessions" className="px-6 py-2.5 text-xs font-bold rounded-xl bg-gray-800 hover:bg-gray-700 text-white transition-colors">
          Return to My Sessions
        </Link>
      </div>
    );
  }

  // ─── LOBBY ────────────────────────────────────────────────────────────────────
  if (step === "LOBBY") {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 font-sans">
        <div className="max-w-xl w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 space-y-6 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center space-x-2 bg-indigo-950 border border-indigo-800/50 px-3 py-1 rounded-full text-xs font-mono font-bold text-indigo-300">
              <span>// ORVIX MEET LOBBY</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">Ready to Join?</h1>
            <p className="text-xs text-gray-400">
              Topic: <strong className="text-white">{TOPIC_LABELS[tokenData.topic] || tokenData.topic}</strong> with{" "}
              <strong className="text-indigo-400">{tokenData.otherParticipantName}</strong>
            </p>
          </div>

          {/* Camera Preview */}
          <div className="relative aspect-video bg-gray-950 rounded-2xl border border-gray-800 overflow-hidden flex items-center justify-center">
            <video
              ref={prejoinVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover transform -scale-x-100 ${isCameraOff ? "hidden" : "block"}`}
            />
            {isCameraOff && (
              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="w-16 h-16 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 text-xl font-bold font-mono">
                  {tokenData.participantName.substring(0, 2).toUpperCase()}
                </div>
                <span className="text-xs font-mono text-gray-400">Camera Turned Off</span>
              </div>
            )}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
              <span className="text-xs font-bold text-gray-300 bg-gray-900/80 backdrop-blur-md px-3 py-1 rounded-lg border border-gray-800">
                {tokenData.participantName} ({tokenData.participantRole})
              </span>
              <div className="flex items-center space-x-2">
                <button onClick={toggleMic} className={`p-2 rounded-xl text-xs font-bold transition-colors ${isMicMuted ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-gray-800 text-white"}`}>
                  {isMicMuted ? "🎤 Muted" : "🎙️ Mic On"}
                </button>
                <button onClick={toggleCamera} className={`p-2 rounded-xl text-xs font-bold transition-colors ${isCameraOff ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-gray-800 text-white"}`}>
                  {isCameraOff ? "📷 Cam Off" : "📹 Cam On"}
                </button>
              </div>
            </div>
          </div>

          {/* Device status */}
          <div className="grid grid-cols-2 gap-4 bg-gray-950/60 border border-gray-800/80 p-4 rounded-2xl text-xs font-mono">
            <div className="flex items-center space-x-2">
              <span className={`w-2.5 h-2.5 rounded-full ${micStatus === "CONNECTED" ? "bg-emerald-400" : "bg-amber-400"}`} />
              <span className="text-gray-400">Microphone:</span>
              <span className="font-bold text-white">{micStatus}</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`w-2.5 h-2.5 rounded-full ${cameraStatus === "CONNECTED" ? "bg-emerald-400" : "bg-amber-400"}`} />
              <span className="text-gray-400">Camera:</span>
              <span className="font-bold text-white">{cameraStatus}</span>
            </div>
          </div>

          {deviceError && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium text-center">
              ⚠️ {deviceError}
            </div>
          )}

          <div className="text-center p-3 rounded-2xl bg-indigo-950/40 border border-indigo-900/50">
            {tokenData.isOtherParticipantWaiting ? (
              <p className="text-xs font-mono text-emerald-400 font-bold flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                {tokenData.otherParticipantName} is already waiting.
              </p>
            ) : (
              <p className="text-xs font-mono text-gray-400">
                You are the first participant. {tokenData.otherParticipantName} will be notified.
              </p>
            )}
          </div>

          <button
            onClick={handleJoin}
            className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wider uppercase shadow-xl shadow-indigo-600/30 transition-all"
          >
            JOIN NOW ↗
          </button>
        </div>
      </div>
    );
  }

  // ─── ACTIVE MEETING ROOM ──────────────────────────────────────────────────────
  if (step === "ACTIVE") {
    const participantCount = 1 + remoteParticipants.length;

    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col font-sans select-none relative">
        {/* Hidden remote audio element */}
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        {/* Toast */}
        {/* Connection state banner */}
        {connectionState === "RECONNECTING" && (
          <div className="bg-amber-600/90 text-white px-6 py-2 text-xs font-mono font-bold text-center animate-pulse">
            🔄 Reconnecting to meeting…
          </div>
        )}
        {connectionState === "FAILED" && (
          <div className="bg-red-600/90 text-white px-6 py-2 text-xs font-mono font-bold text-center">
            ⚠ Connection failed. Please refresh and rejoin.
          </div>
        )}

        {/* Device Settings Modal */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 max-w-md w-full space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                <h3 className="text-sm font-extrabold font-mono text-white uppercase tracking-wider">⚙️ Media Settings</h3>
                <button onClick={() => setShowSettingsModal(false)} className="text-gray-400 hover:text-white text-xs font-mono">✕ CLOSE</button>
              </div>
              <div className="space-y-4 text-xs font-mono">
                <div className="space-y-2">
                  <label className="text-gray-400 font-bold block">Microphone</label>
                  <select value={selectedMicId} onChange={(e) => handleMicChange(e.target.value)} className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    {audioInputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
                  </select>
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[10px] text-gray-400"><span>Live Input</span><span>{audioLevel}%</span></div>
                    <div className="w-full h-2 bg-gray-950 rounded-full overflow-hidden border border-gray-800">
                      <div className="h-full bg-emerald-400 transition-all duration-75" style={{ width: `${audioLevel}%` }} />
                    </div>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-gray-400 font-bold block">Camera</label>
                  <select value={selectedCamId} onChange={(e) => handleCamChange(e.target.value)} className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    {videoInputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
                  </select>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-gray-400 font-bold block">Speaker / Output</label>
                  <select value={selectedSpeakerId} onChange={(e) => handleSpeakerChange(e.target.value)} className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    {audioOutputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Speaker ${i + 1}`}</option>)}
                  </select>
                </div>
              </div>
              <button onClick={() => setShowSettingsModal(false)} className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase font-mono tracking-wider">Apply Settings</button>
            </div>
          </div>
        )}

        {/* Header */}
        <header className="h-16 px-6 border-b border-gray-800 bg-gray-900/90 backdrop-blur-md flex items-center justify-between z-20">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 font-mono">
              <span className="text-indigo-400 font-extrabold">//</span>
              <span className="text-sm font-black tracking-wider uppercase text-white">ORVIX MEET</span>
            </div>
            <span className="text-gray-700">|</span>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold uppercase bg-indigo-950 text-indigo-300 border border-indigo-800/50">
                {TOPIC_LABELS[tokenData.topic] || tokenData.topic}
              </span>
              <span className="text-xs font-mono text-indigo-400 font-bold bg-gray-800 px-2.5 py-0.5 rounded-md">
                ⏱ {formatTimer(elapsedSeconds)}
              </span>
            </div>
          </div>
          <div
            className={`flex items-center space-x-2 px-3 py-1 rounded-full text-[11px] font-mono font-semibold border ${
              connectionQuality === "EXCELLENT" ? "bg-emerald-950/60 border-emerald-800/50 text-emerald-400"
              : connectionQuality === "GOOD" ? "bg-indigo-950/60 border-indigo-800/50 text-indigo-400"
              : "bg-amber-950/60 border-amber-800/50 text-amber-400"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
            <span>{connectionQuality} ({connectionRtt}ms RTT)</span>
          </div>
        </header>

        {/* Screen share banner */}
        {isScreenSharing && (
          <div className="bg-indigo-600/90 text-white px-6 py-2 border-b border-indigo-500/50 flex items-center justify-between text-xs font-mono font-bold">
            <div className="flex items-center space-x-2">
              <span className="animate-pulse">🖥️</span>
              <span>{screenSharerName} is sharing their screen</span>
            </div>
            <button onClick={handleStopScreenShare} className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] uppercase font-bold">
              Stop Sharing
            </button>
          </div>
        )}

        {/* Main content */}
        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 p-6 flex flex-col justify-center max-w-7xl mx-auto w-full">

            {/* SCREEN SHARE LAYOUT */}
            {layoutMode === "SCREEN_SHARE" && isScreenSharing ? (
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
                <div className="lg:col-span-3 aspect-video bg-gray-900 rounded-3xl border-2 border-indigo-500/50 overflow-hidden shadow-2xl relative flex items-center justify-center">
                  <video ref={screenShareVideoRef} autoPlay playsInline className="w-full h-full object-contain" />
                  <div className="absolute top-4 left-4 bg-gray-950/80 backdrop-blur-md px-3 py-1 rounded-xl border border-gray-800 text-xs font-mono font-bold text-indigo-300">
                    🖥️ {screenSharerName}&apos;s Screen
                  </div>
                </div>
                <div className="lg:col-span-1 space-y-4">
                  {/* Local side tile */}
                  <div className="aspect-video bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative flex items-center justify-center">
                    <video ref={activeLocalVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover -scale-x-100 ${isCameraOff ? "hidden" : "block"}`} />
                    {isCameraOff && <span className="text-xs font-mono text-gray-400">Camera Off</span>}
                    <div className="absolute bottom-2 left-2 bg-gray-950/80 px-2 py-0.5 rounded text-[10px] font-mono text-white">You</div>
                  </div>
                  {/* Remote side tile */}
                  <div className="aspect-video bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative flex items-center justify-center text-center p-4">
                    {isPartnerJoined ? (
                      <>
                        <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover absolute inset-0" />
                        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/60">
                          <div className="w-10 h-10 rounded-full bg-indigo-600/20 border border-indigo-500 flex items-center justify-center text-indigo-300 font-bold font-mono text-sm">
                            {tokenData.otherParticipantName.substring(0, 2).toUpperCase()}
                          </div>
                        </div>
                      </>
                    ) : <span className="text-xs font-mono text-gray-500">Waiting…</span>}
                  </div>
                </div>
              </div>

            ) : layoutMode === "SPEAKER" || pinnedParticipant ? (
              /* SPEAKER / PINNED LAYOUT */
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
                <div className="lg:col-span-3 aspect-video bg-gray-900 rounded-3xl border-2 border-indigo-500/40 overflow-hidden shadow-2xl relative flex items-center justify-center">
                  {pinnedParticipant === "LOCAL" || (activeSpeaker === "LOCAL" && !pinnedParticipant) ? (
                    <>
                      <video ref={activeLocalVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover -scale-x-100 ${isCameraOff ? "hidden" : "block"}`} />
                      {isCameraOff && <div className="text-center space-y-2"><div className="w-20 h-20 rounded-full bg-indigo-600/20 border border-indigo-500 flex items-center justify-center text-indigo-400 font-bold font-mono text-xl mx-auto">{tokenData.participantName.substring(0, 2).toUpperCase()}</div></div>}
                    </>
                  ) : (
                    <div className="text-center space-y-3 relative w-full h-full flex items-center justify-center">
                      <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
                      <div className="relative z-10 text-center space-y-2">
                        <div className="w-24 h-24 rounded-full bg-indigo-600/20 border-2 border-indigo-500 flex items-center justify-center text-indigo-300 font-black text-3xl font-mono mx-auto">
                          {tokenData.otherParticipantName.substring(0, 2).toUpperCase()}
                        </div>
                        <h3 className="text-base font-bold text-white">{tokenData.otherParticipantName}</h3>
                      </div>
                    </div>
                  )}
                  <div className="absolute top-4 left-4 bg-indigo-600/90 text-white px-3 py-1 rounded-xl text-xs font-mono font-bold">
                    📌 {pinnedParticipant ? "Pinned" : "Active Speaker"}
                  </div>
                </div>
                <div className="lg:col-span-1 aspect-video bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative flex items-center justify-center">
                  <p className="text-xs font-bold text-gray-300">
                    {pinnedParticipant === "LOCAL" ? tokenData.otherParticipantName : tokenData.participantName}
                  </p>
                  <button onClick={() => setPinnedParticipant(null)} className="absolute bottom-2 text-[10px] font-mono text-indigo-400 hover:underline">Reset View</button>
                </div>
              </div>

            ) : (
              /* GRID LAYOUT */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* Local tile */}
                <div className={`relative aspect-video bg-gray-900 rounded-3xl border transition-all duration-300 overflow-hidden shadow-2xl flex items-center justify-center ${activeSpeaker === "LOCAL" ? "border-2 border-emerald-400 ring-4 ring-emerald-500/20" : "border-gray-800"}`}>
                  <video ref={activeLocalVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover -scale-x-100 ${isCameraOff ? "hidden" : "block"}`} />
                  {isCameraOff && (
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="w-20 h-20 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-extrabold text-2xl font-mono">
                        {tokenData.participantName.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs font-mono text-gray-400">Camera Off</span>
                    </div>
                  )}
                  {activeSpeaker === "LOCAL" && (
                    <div className="absolute top-4 left-4 bg-emerald-500 text-gray-950 px-3 py-1 rounded-full text-[11px] font-mono font-bold flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-gray-950 animate-ping" />
                      <span>● SPEAKING</span>
                    </div>
                  )}
                  {handRaised && (
                    <div className="absolute top-4 left-4 bg-amber-500 text-gray-950 px-3 py-1 rounded-full text-[11px] font-mono font-bold flex items-center space-x-1 z-20">
                      <span>✋</span><span>HAND RAISED</span>
                    </div>
                  )}
                  <ReactionOverlay reactions={floatingReactions} senderId="LOCAL" />
                  <button onClick={() => setPinnedParticipant(pinnedParticipant === "LOCAL" ? null : "LOCAL")} className="absolute top-4 right-4 bg-gray-950/80 hover:bg-gray-800 p-2 rounded-xl text-xs font-mono text-gray-300 border border-gray-800">
                    📌 {pinnedParticipant === "LOCAL" ? "Unpin" : "Pin"}
                  </button>
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                    <div className="bg-gray-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-gray-800 text-xs font-bold text-white flex items-center space-x-2">
                      <span>{tokenData.participantName} (You)</span>
                      <span className="text-[10px] text-indigo-400 uppercase font-mono">[{tokenData.participantRole}]</span>
                    </div>
                    {isMicMuted && <div className="bg-red-500/90 text-white px-2.5 py-1 rounded-lg text-xs font-mono font-bold">🎤 MUTED</div>}
                  </div>
                </div>

                {/* Remote tile */}
                <div className={`relative aspect-video bg-gray-900 rounded-3xl border transition-all duration-300 overflow-hidden shadow-2xl flex flex-col items-center justify-center text-center p-8 space-y-4 ${activeSpeaker === "REMOTE" ? "border-2 border-emerald-400 ring-4 ring-emerald-500/20" : "border-gray-800"}`}>
                  {isPartnerJoined ? (
                    <>
                      <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
                      {/* Overlay content on top of remote video */}
                      <div className="relative z-10 flex flex-col items-center space-y-2">
                        <div className="w-24 h-24 rounded-full bg-indigo-600/20 border-2 border-indigo-500 flex items-center justify-center text-indigo-300 font-black text-3xl font-mono">
                          {tokenData.otherParticipantName.substring(0, 2).toUpperCase()}
                        </div>
                        <h3 className="text-base font-bold text-white">{tokenData.otherParticipantName}</h3>
                        <p className="text-xs text-emerald-400 font-mono font-semibold">● Live</p>
                      </div>
                      {activeSpeaker === "REMOTE" && (
                        <div className="absolute top-4 left-4 bg-emerald-500 text-gray-950 px-3 py-1 rounded-full text-[11px] font-mono font-bold flex items-center space-x-1.5 z-20">
                          <span className="w-2 h-2 rounded-full bg-gray-950 animate-ping" />
                          <span>● SPEAKING</span>
                        </div>
                      )}
                      {partnerHandRaised && (
                        <div className="absolute top-4 left-4 bg-amber-500 text-gray-950 px-3 py-1 rounded-full text-[11px] font-mono font-bold flex items-center space-x-1 z-20">
                          <span>✋</span><span>HAND RAISED</span>
                        </div>
                      )}
                      <ReactionOverlay reactions={floatingReactions} senderId="REMOTE" />
                      <button onClick={() => setPinnedParticipant(pinnedParticipant === "REMOTE" ? null : "REMOTE")} className="absolute top-4 right-4 bg-gray-950/80 hover:bg-gray-800 p-2 rounded-xl text-xs font-mono text-gray-300 border border-gray-800 z-20">
                        📌 {pinnedParticipant === "REMOTE" ? "Unpin" : "Pin"}
                      </button>
                      <div className="absolute bottom-4 left-4 bg-gray-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-gray-800 text-xs font-bold text-gray-300 z-20">
                        <span>{tokenData.otherParticipantName}</span>
                        <span className="text-[10px] text-indigo-400 uppercase font-mono ml-2">[{tokenData.otherParticipantRole}]</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-20 h-20 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-gray-400 text-3xl animate-pulse">👤</div>
                      <div className="space-y-2 max-w-sm">
                        <h3 className="text-base font-bold text-white">Waiting for {tokenData.otherParticipantName}…</h3>
                        <p className="text-xs text-gray-400 leading-relaxed font-mono">You are the first here. They will be notified when they log in.</p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </main>

          {/* People drawer */}
          {showPeoplePanel && (
            <PeopleDrawer
              localParticipant={localParticipant}
              localName={tokenData.participantName}
              localRole={tokenData.participantRole}
              remoteParticipants={remoteParticipants}
              otherParticipantName={tokenData.otherParticipantName}
              otherParticipantRole={tokenData.otherParticipantRole}
              handRaised={handRaised}
              partnerHandRaised={partnerHandRaised}
              isScreenSharing={isScreenSharing}
              onClose={() => setShowPeoplePanel(false)}
              isHost={tokenData.isHost}
              isMeetingLocked={isMeetingLocked}
              onToggleLockMeeting={handleToggleLockMeeting}
              onMuteParticipant={handleMuteParticipant}
              onDisableCamera={handleDisableCamera}
              onRemoveParticipant={handleRemoveParticipant}
              onAdmitParticipant={handleAdmitParticipant}
              onRejectParticipant={handleRejectParticipant}
              waitingParticipants={
                !tokenData.isHost
                  ? []
                  : !isPartnerJoined && tokenData.isOtherParticipantWaiting
                  ? [{ id: "p1", name: tokenData.otherParticipantName, role: tokenData.otherParticipantRole }]
                  : []
              }
            />
          )}

          {/* Chat panel */}
          {showChat && (
            <ChatPanel
              messages={messages}
              chatInput={chatInput}
              setChatInput={setChatInput}
              sendMessage={sendMessage}
              rateLimitExceeded={rateLimitExceeded}
              onClose={() => setShowChat(false)}
            />
          )}

          {/* Engineering context panel */}
          {showEngineeringPanel && (
            <EngineeringPanel
              contextData={contextData}
              loading={contextLoading}
              error={contextError}
              onClose={() => setShowEngineeringPanel(false)}
            />
          )}

          {/* Collaborative workspace panel */}
          {showWorkspacePanel && tokenData && (
            <WorkspacePanel
              sessionId={sessionId}
              isMentor={tokenData.isHost}
              onClose={() => setShowWorkspacePanel(false)}
              onNotifyPeerWorkspaceUpdate={handleNotifyPeerWorkspaceUpdate}
              refreshRef={onWorkspaceUpdatedRef}
            />
          )}
        </div>

        {/* End Meeting For Everyone Modal */}
        {showEndConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 max-w-md w-full space-y-6 shadow-2xl text-center font-sans">
              <div className="w-12 h-12 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 text-xl font-bold font-mono mx-auto">
                ⚠️
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-black text-white">End meeting for everyone?</h3>
                <p className="text-xs text-gray-400 leading-relaxed font-mono">
                  This will end the session for all connected participants and mark the session as completed.
                </p>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs">
                <button
                  onClick={() => setShowEndConfirmModal(false)}
                  className="flex-1 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-bold transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleEndForEveryone}
                  className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-lg shadow-rose-600/30 transition"
                >
                  End Meeting
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toolbar */}
        <MeetToolbar
          isMicMuted={isMicMuted}
          isCameraOff={isCameraOff}
          isScreenSharing={isScreenSharing}
          showChat={showChat}
          showPeoplePanel={showPeoplePanel}
          showEngineeringPanel={showEngineeringPanel}
          showWorkspacePanel={showWorkspacePanel}
          showReactionBar={showReactionBar}
          handRaised={handRaised}
          isFullscreen={isFullscreen}
          layoutMode={layoutMode}
          unreadCount={unreadCount}
          participantCount={participantCount}
          onToggleMic={toggleMic}
          onToggleCamera={toggleCamera}
          onToggleScreenShare={isScreenSharing ? handleStopScreenShare : handleStartScreenShare}
          onToggleChat={() => {
            setShowChat((v) => !v);
            setShowPeoplePanel(false);
            setShowEngineeringPanel(false);
            setShowWorkspacePanel(false);
          }}
          onTogglePeople={() => {
            setShowPeoplePanel((v) => !v);
            setShowChat(false);
            setShowEngineeringPanel(false);
            setShowWorkspacePanel(false);
          }}
          onToggleEngineering={() => {
            setShowEngineeringPanel((v) => !v);
            setShowPeoplePanel(false);
            setShowChat(false);
            setShowWorkspacePanel(false);
          }}
          onToggleWorkspace={() => {
            setShowWorkspacePanel((v) => !v);
            setShowPeoplePanel(false);
            setShowChat(false);
            setShowEngineeringPanel(false);
          }}
          onToggleReactionBar={() => setShowReactionBar((v) => !v)}
          onSendReaction={(emoji) => { sendReaction(emoji); setShowReactionBar(false); }}
          onToggleHand={toggleHand}
          onToggleFullscreen={toggleFullscreen}
          onToggleLayout={() => setLayoutMode((m) => m === "GRID" ? "SPEAKER" : "GRID")}
          onOpenSettings={() => setShowSettingsModal(true)}
          onLeave={handleLeave}
        />
      </div>
    );
  }

  // ─── WAITING ROOM ─────────────────────────────────────────────────────────────
  if (step === "WAITING") {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 text-2xl font-bold font-mono mx-auto animate-pulse">
            ⏳
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-white">Waiting for your mentor…</h2>
            <p className="text-xs text-gray-400 leading-relaxed">
              Your mentor (<strong className="text-indigo-400">{tokenData.otherParticipantName}</strong>) will let you into the meeting shortly.
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-gray-950 border border-gray-800 text-[11px] font-mono text-gray-400">
            Topic: <strong className="text-white">{TOPIC_LABELS[tokenData.topic] || tokenData.topic}</strong>
          </div>
          <button
            onClick={() => setStep("LOBBY")}
            className="w-full py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold font-mono transition-colors"
          >
            Return to Lobby
          </button>
        </div>
      </div>
    );
  }

  // ─── ENDED ────────────────────────────────────────────────────────────────────
  const canRejoin = !wasRemoved && !wasRejected && !isMeetingEnded;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-2xl font-mono font-bold mx-auto">
          {wasRemoved || wasRejected ? "🚫" : "✓"}
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black tracking-tight">
            {wasRemoved
              ? "REMOVED FROM MEETING"
              : wasRejected
              ? "ADMISSION DENIED"
              : isMeetingEnded
              ? "MEETING ENDED FOR EVERYONE"
              : "SESSION ENDED"}
          </h1>
          <p className="text-xs text-gray-400 leading-relaxed">
            {wasRemoved
              ? "You were removed from this meeting by the host."
              : wasRejected
              ? "You were not admitted to this meeting by the host."
              : isMeetingEnded
              ? "The host has ended this meeting for all participants."
              : `Your Orvix Meet session with ${tokenData.otherParticipantName} has completed.`}
          </p>
        </div>
        <div className="pt-2 space-y-3">
          {canRejoin && (
            <button onClick={handleRejoin} className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs font-mono tracking-wider uppercase shadow-lg transition-all">
              REJOIN MEETING
            </button>
          )}
          <Link href="/sessions" className="block w-full py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold text-xs font-mono tracking-wider uppercase transition-all">
            RETURN TO MY SESSIONS
          </Link>
        </div>
      </div>
    </div>
  );
}
