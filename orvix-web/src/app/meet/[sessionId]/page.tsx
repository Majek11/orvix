"use client";

import { use, useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { toast as sonnerToast } from "sonner";
import { ConnectionQuality, DisconnectReason } from "livekit-client";
import {
  fetchMeetJoinInfo,
  fetchMeetToken,
  fetchMeetState,
  endMeetSession,
  MeetJoinInfo,
  MeetTokenResponse,
  MeetStateResponse,
  MeetHostActionResponse,
  admitParticipantApi,
  rejectParticipantApi,
  muteParticipantApi,
  allowMicrophoneApi,
  disableCameraApi,
  allowCameraApi,
  removeParticipantApi,
  lockMeetingApi,
  unlockMeetingApi,
  fetchMeetContext,
  MeetContextResponse,
} from "@/lib/meetApi";
import { TOPIC_LABELS } from "@/lib/mentorshipApi";
import { useLiveKitRoom } from "./hooks/useLiveKitRoom";
import { useMeetDataChannel } from "./hooks/useMeetDataChannel";
import { LayoutMode } from "./types";
import ChatPanel from "./components/ChatPanel";
import PeopleDrawer from "./components/PeopleDrawer";
import MeetToolbar from "./components/MeetToolbar";
import ReactionOverlay from "./components/ReactionOverlay";
import EngineeringPanel from "./components/EngineeringPanel";
import WorkspacePanel from "./components/WorkspacePanel";
import { TrackAudio, TrackVideo } from "./components/TrackView";

type Step = "LOBBY" | "WAITING" | "ACTIVE" | "ENDED";
type EndedReason = "LEFT" | "REMOVED" | "REJECTED" | "MEETING_ENDED" | "CONNECTION_LOST" | "OTHER_TAB";

// The app's toaster sits at the bottom centre, which is where the meeting toolbar is; meeting
// notices go to the top so they never cover the controls.
const AT_TOP = { position: "top-center" as const };
const toast = Object.assign((msg: string) => sonnerToast(msg, AT_TOP), {
  success: (msg: string) => sonnerToast.success(msg, AT_TOP),
  warning: (msg: string) => sonnerToast.warning(msg, AT_TOP),
  error: (msg: string) => sonnerToast.error(msg, AT_TOP),
});

const WAITING_POLL_MS = 4000;
const HOST_STATE_POLL_MS = 4000;

const QUALITY_LABEL: Record<string, string> = {
  [ConnectionQuality.Excellent]: "EXCELLENT",
  [ConnectionQuality.Good]: "GOOD",
  [ConnectionQuality.Poor]: "POOR",
  [ConnectionQuality.Lost]: "LOST",
  [ConnectionQuality.Unknown]: "MEASURING",
};

export default function OrvixMeetPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);

  // ── Session & join state ─────────────────────────────────────────────────────
  const [joinInfo, setJoinInfo] = useState<MeetJoinInfo | null>(null);
  const [tokenData, setTokenData] = useState<MeetTokenResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("LOBBY");
  const [endedReason, setEndedReason] = useState<EndedReason | null>(null);
  const [joining, setJoining] = useState(false);

  // ── Host state (server-authoritative, polled) ────────────────────────────────
  const [hostState, setHostState] = useState<MeetStateResponse | null>(null);
  const [showEndConfirmModal, setShowEndConfirmModal] = useState(false);

  // ── Lobby media state ────────────────────────────────────────────────────────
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
  const [audioLevel, setAudioLevel] = useState(0);

  // ── Meeting room UI state ───────────────────────────────────────────────────
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("GRID");
  const [pinnedParticipant, setPinnedParticipant] = useState<"LOCAL" | "REMOTE" | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // ── Panel visibility state ──────────────────────────────────────────────────
  const [showPeoplePanel, setShowPeoplePanel] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showEngineeringPanel, setShowEngineeringPanel] = useState(false);
  const [showWorkspacePanel, setShowWorkspacePanel] = useState(false);
  const [showReactionBar, setShowReactionBar] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [lastSeenMessageCount, setLastSeenMessageCount] = useState(0);

  // ── Engineering context state ────────────────────────────────────────────────
  const [contextData, setContextData] = useState<MeetContextResponse | null>(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [contextError, setContextError] = useState<string | null>(null);

  const [chatInput, setChatInput] = useState("");

  // ── Refs (lobby preview only; LiveKit owns the in-call tracks) ───────────────
  const prejoinVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const analyserFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const triggerToast = useCallback((msg: string) => {
    toast(msg);
  }, []);

  const stopPreview = useCallback(() => {
    if (analyserFrameRef.current !== null) cancelAnimationFrame(analyserFrameRef.current);
    analyserFrameRef.current = null;
    audioContextRef.current?.close().catch(() => {});
    audioContextRef.current = null;
    previewStreamRef.current?.getTracks().forEach((t) => t.stop());
    previewStreamRef.current = null;
  }, []);

  // ── LiveKit room connection ──────────────────────────────────────────────────
  const media = useLiveKitRoom(
    tokenData?.serverUrl ?? null,
    tokenData?.token ?? null,
    step === "ACTIVE",
    {
      micEnabled: !isMicMuted && micStatus === "CONNECTED",
      cameraEnabled: !isCameraOff && cameraStatus === "CONNECTED",
      micDeviceId: selectedMicId || undefined,
      cameraDeviceId: selectedCamId || undefined,
    }
  );
  const { room, remote, remoteParticipants, connectionState, disconnectReason } = media;
  const isPartnerJoined = remote !== null;

  // ── LiveKit data channel (chat / reactions / hand / host notices) ───────────
  const {
    messages,
    sendMessage,
    floatingReactions,
    sendReaction,
    partnerHandRaised,
    handRaised,
    toggleHand,
    rateLimitExceeded,
    wasRejected,
    wasRemoved,
    isMeetingEnded,
    publishHostEvent,
    onWorkspaceUpdatedRef,
  } = useMeetDataChannel(
    room,
    tokenData?.participantName ?? "",
    tokenData?.participantRole ?? "",
    tokenData?.otherParticipantName ?? "",
    triggerToast,
    showChat
  );

  // Terminal states come from the media server (authoritative) or from the host's notice.
  const removedNow = wasRemoved || wasRejected || disconnectReason === DisconnectReason.PARTICIPANT_REMOVED;
  const meetingEndedNow = isMeetingEnded || disconnectReason === DisconnectReason.ROOM_DELETED;
  const lostNow =
    disconnectReason !== null && !removedNow && !meetingEndedNow;
  const effectiveStep: Step =
    step === "ACTIVE" && (removedNow || meetingEndedNow || lostNow) ? "ENDED" : step;
  const effectiveEndedReason: EndedReason | null =
    step === "ACTIVE" && removedNow ? "REMOVED"
    : step === "ACTIVE" && meetingEndedNow ? "MEETING_ENDED"
    : step === "ACTIVE" && lostNow
      ? (disconnectReason === DisconnectReason.DUPLICATE_IDENTITY ? "OTHER_TAB" : "CONNECTION_LOST")
    : endedReason;

  // ── Unread chat badge (messages that arrived while the chat panel was closed) ─
  const unread = showChat ? 0 : Math.max(0, messages.length - lastSeenMessageCount);
  const markChatSeen = () => setLastSeenMessageCount(messages.length);

  // ── 1. Load lobby info and engineering context ────────────────────────────────
  useEffect(() => {
    fetchMeetJoinInfo(sessionId)
      .then((info) => setJoinInfo(info))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Unable to open this Orvix Meet session.")
      )
      .finally(() => setLoading(false));

    fetchMeetContext(sessionId)
      .then((data) => {
        setContextData(data);
        setContextError(null);
      })
      .catch(() => setContextError("Engineering context unavailable."))
      .finally(() => setContextLoading(false));
  }, [sessionId]);

  // ── 2. Device list ───────────────────────────────────────────────────────────
  const applyDevices = useCallback((devices: MediaDeviceInfo[]) => {
    const aIn = devices.filter((d) => d.kind === "audioinput");
    const vIn = devices.filter((d) => d.kind === "videoinput");
    const aOut = devices.filter((d) => d.kind === "audiooutput");
    setAudioInputs(aIn);
    setVideoInputs(vIn);
    setAudioOutputs(aOut);
    setSelectedMicId((cur) => cur || aIn[0]?.deviceId || "");
    setSelectedCamId((cur) => cur || vIn[0]?.deviceId || "");
    setSelectedSpeakerId((cur) => cur || aOut[0]?.deviceId || "");
  }, []);

  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md) return;
    const refresh = () => {
      md.enumerateDevices().then(applyDevices).catch(() => {});
    };
    md.enumerateDevices().then(applyDevices).catch(() => {});
    md.addEventListener("devicechange", refresh);
    return () => md.removeEventListener("devicechange", refresh);
  }, [applyDevices]);

  // ── 3. Lobby camera/mic preview ──────────────────────────────────────────────
  const startAnalyser = useCallback((stream: MediaStream) => {
    const AudioCtx = window.AudioContext || (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx || stream.getAudioTracks().length === 0) return;
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    ctx.createMediaStreamSource(stream).connect(analyser);
    audioContextRef.current = ctx;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(data);
      const avg = data.reduce((s, v) => s + v, 0) / data.length;
      setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
      analyserFrameRef.current = requestAnimationFrame(tick);
    };
    analyserFrameRef.current = requestAnimationFrame(tick);
  }, []);

  const startPreview = useCallback(() => {
    const md = navigator.mediaDevices;
    const unsupported = Object.assign(new Error("unsupported"), { name: "Unsupported" });
    (md ? md.getUserMedia({ video: true, audio: true }) : Promise.reject(unsupported))
      .then((stream) => {
        previewStreamRef.current = stream;
        setMicStatus("CONNECTED");
        setCameraStatus("CONNECTED");
        setDeviceError(null);
        if (prejoinVideoRef.current) prejoinVideoRef.current.srcObject = stream;
        md.enumerateDevices().then(applyDevices).catch(() => {});
        startAnalyser(stream);
      })
      .catch((err: unknown) => {
        const name = err instanceof Error ? err.name : "";
        if (!md || name === "Unsupported") {
          setMicStatus("DENIED");
          setCameraStatus("DENIED");
          setDeviceError("This browser cannot access a camera or microphone.");
          return;
        }
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setDeviceError("Camera or microphone permission was denied. You can still join and listen.");
          setMicStatus("DENIED");
          setCameraStatus("DENIED");
          return;
        }
        // Retry with audio only (no camera, or the camera is busy).
        md.getUserMedia({ video: false, audio: true })
          .then((audio) => {
            previewStreamRef.current = audio;
            setMicStatus("CONNECTED");
            setCameraStatus("DENIED");
            setIsCameraOff(true);
            setDeviceError("No camera is available. You can join with audio only.");
            startAnalyser(audio);
          })
          .catch(() => {
            setMicStatus("DENIED");
            setCameraStatus("DENIED");
            setDeviceError("No microphone or camera was found. You can still join and listen.");
          });
      });
  }, [applyDevices, startAnalyser]);

  const canPreview = !loading && joinInfo !== null && joinInfo.mediaAvailable && step === "LOBBY";
  useEffect(() => {
    if (!canPreview) return;
    startPreview();
    return () => stopPreview();
  }, [canPreview, startPreview, stopPreview]);

  // ── 4. Waiting room: ask again until the host admits us ───────────────────────
  useEffect(() => {
    if (step !== "WAITING") return;
    const id = setInterval(() => {
      fetchMeetToken(sessionId)
        .then((t) => {
          if (t.admission === "ADMITTED") {
            stopPreview();
            setTokenData(t);
            setStep("ACTIVE");
            triggerToast("The host admitted you.");
          }
        })
        .catch((err: unknown) => {
          setEndedReason("REJECTED");
          setStep("ENDED");
          triggerToast(err instanceof Error ? err.message : "You could not be admitted.");
        });
    }, WAITING_POLL_MS);
    return () => clearInterval(id);
  }, [step, sessionId, stopPreview, triggerToast]);

  // ── 5. Host: poll server state (waiting list, saved restrictions, lock) ──────
  const isHost = tokenData?.isHost ?? joinInfo?.isHost ?? false;
  const refreshHostState = useCallback(() => {
    fetchMeetState(sessionId).then(setHostState).catch(() => {});
  }, [sessionId]);
  useEffect(() => {
    if (effectiveStep !== "ACTIVE" || !isHost) return;
    fetchMeetState(sessionId).then(setHostState).catch(() => {});
    const id = setInterval(refreshHostState, HOST_STATE_POLL_MS);
    return () => clearInterval(id);
  }, [effectiveStep, isHost, sessionId, refreshHostState]);

  // ── 6. Meeting timer ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (effectiveStep !== "ACTIVE") return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [effectiveStep]);

  // ── Partner join notice (from real LiveKit presence) ──────────────────────────
  const partnerSeenRef = useRef(false);
  useEffect(() => {
    if (isPartnerJoined && !partnerSeenRef.current) {
      partnerSeenRef.current = true;
      toast(`${tokenData?.otherParticipantName ?? "Participant"} joined the meeting.`);
    } else if (!isPartnerJoined && partnerSeenRef.current) {
      partnerSeenRef.current = false;
      toast(`${tokenData?.otherParticipantName ?? "Participant"} left the meeting.`);
    }
  }, [isPartnerJoined, tokenData?.otherParticipantName]);

  // ── Device switching ──────────────────────────────────────────────────────────
  const restartPreviewWith = (constraints: MediaStreamConstraints) => {
    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((s) => {
        stopPreview();
        previewStreamRef.current = s;
        if (prejoinVideoRef.current) prejoinVideoRef.current.srcObject = s;
        startAnalyser(s);
      })
      .catch(() => triggerToast("That device could not be started."));
  };

  const handleMicChange = async (deviceId: string) => {
    setSelectedMicId(deviceId);
    if (effectiveStep === "ACTIVE") {
      await media.switchDevice("audioinput", deviceId);
      triggerToast("Microphone updated.");
    } else {
      restartPreviewWith({ audio: { deviceId: { exact: deviceId } }, video: selectedCamId ? { deviceId: { exact: selectedCamId } } : true });
    }
  };

  const handleCamChange = async (deviceId: string) => {
    setSelectedCamId(deviceId);
    if (effectiveStep === "ACTIVE") {
      await media.switchDevice("videoinput", deviceId);
      triggerToast("Camera updated.");
    } else {
      restartPreviewWith({ video: { deviceId: { exact: deviceId } }, audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true });
    }
  };

  const handleSpeakerChange = (deviceId: string) => {
    setSelectedSpeakerId(deviceId);
    if (effectiveStep === "ACTIVE") media.switchDevice("audiooutput", deviceId).catch(() => {});
    triggerToast("Speaker updated.");
  };

  // ── Media toggles ─────────────────────────────────────────────────────────────
  const inCall = effectiveStep === "ACTIVE";
  const micOff = inCall ? !media.micEnabled : isMicMuted;
  const camOff = inCall ? !media.cameraEnabled : isCameraOff;

  const toggleMic = () => {
    if (inCall) {
      media.setMicEnabled(!media.micEnabled);
      return;
    }
    previewStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = isMicMuted));
    setIsMicMuted((v) => !v);
  };

  const toggleCamera = () => {
    if (inCall) {
      media.setCameraEnabled(!media.cameraEnabled);
      return;
    }
    previewStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = isCameraOff));
    setIsCameraOff((v) => !v);
  };

  const toggleScreenShare = () => {
    media.setScreenShareEnabled(!media.screenSharing);
  };

  // ── Fullscreen ────────────────────────────────────────────────────────────────
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(console.warn);
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(console.warn);
    }
  };

  // ── Host actions ──────────────────────────────────────────────────────────────
  // Every action is saved server-side; the toast says whether it was applied to the live room.
  const runHostAction = async (
    action: () => Promise<MeetHostActionResponse>,
    notice: Parameters<typeof publishHostEvent>[0] | null,
    failure: string
  ) => {
    try {
      const result = await action();
      if (notice) publishHostEvent(notice);
      if (result.providerApplied) toast.success(result.message);
      else toast.warning(result.message);
      refreshHostState();
      return result;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : failure);
      return null;
    }
  };

  const meetLocked = hostState?.meetLocked ?? joinInfo?.meetLocked ?? false;
  const handleToggleLockMeeting = async () => {
    const next = !meetLocked;
    const result = await runHostAction(
      () => (next ? lockMeetingApi(sessionId) : unlockMeetingApi(sessionId)),
      { type: "MEETING_LOCKED", payload: { locked: next } },
      "Failed to change the meeting lock."
    );
    if (result) setHostState((s) => (s ? { ...s, meetLocked: next } : s));
  };

  const handleAdmitParticipant = (id: string) =>
    runHostAction(() => admitParticipantApi(sessionId, id), { type: "PARTICIPANT_ADMITTED", payload: { targetId: id } }, "Failed to admit participant.");
  const handleRejectParticipant = (id: string) =>
    runHostAction(() => rejectParticipantApi(sessionId, id), { type: "PARTICIPANT_REJECTED", payload: { targetId: id } }, "Failed to reject participant.");
  const handleMuteParticipant = (id: string) =>
    runHostAction(() => muteParticipantApi(sessionId, id), { type: "PARTICIPANT_MUTED", payload: { targetId: id } }, "Failed to mute participant.");
  const handleAllowMicrophone = (id: string) =>
    runHostAction(() => allowMicrophoneApi(sessionId, id), null, "Failed to allow the microphone.");
  const handleDisableCamera = (id: string) =>
    runHostAction(() => disableCameraApi(sessionId, id), { type: "PARTICIPANT_CAMERA_DISABLED", payload: { targetId: id } }, "Failed to disable camera.");
  const handleAllowCamera = (id: string) =>
    runHostAction(() => allowCameraApi(sessionId, id), null, "Failed to allow the camera.");
  const handleRemoveParticipant = (id: string) =>
    runHostAction(() => removeParticipantApi(sessionId, id), { type: "PARTICIPANT_REMOVED", payload: { targetId: id } }, "Failed to remove participant.");

  const handleEndForEveryone = async () => {
    setShowEndConfirmModal(false);
    publishHostEvent({ type: "MEETING_ENDED", payload: {} });
    try {
      const result = await endMeetSession(sessionId);
      if (!result.providerApplied) toast.warning(result.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The meeting could not be ended.");
      return;
    }
    await media.leave();
    setEndedReason("MEETING_ENDED");
    setStep("ENDED");
  };

  const handleNotifyPeerWorkspaceUpdate = useCallback(() => {
    publishHostEvent({ type: "WORKSPACE_UPDATED", payload: {} });
  }, [publishHostEvent]);

  // ── Join / Leave / Rejoin ─────────────────────────────────────────────────────
  const handleJoin = async () => {
    setJoining(true);
    try {
      // A fresh short-lived token at the moment of joining.
      const t = await fetchMeetToken(sessionId);
      setTokenData(t);
      if (t.admission === "WAITING_FOR_HOST") {
        setStep("WAITING");
      } else {
        stopPreview();
        setElapsedSeconds(0);
        setStep("ACTIVE");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to join the meeting.");
    } finally {
      setJoining(false);
    }
  };

  const leaveMeeting = async () => {
    setShowEndConfirmModal(false);
    await media.leave();
    setEndedReason("LEFT");
    setStep("ENDED");
  };

  const handleLeave = () => {
    if (isHost) {
      setShowEndConfirmModal(true);
      return;
    }
    leaveMeeting();
  };

  const canRejoin =
    effectiveEndedReason === "LEFT" || effectiveEndedReason === "CONNECTION_LOST" || effectiveEndedReason === "OTHER_TAB";
  const handleRejoin = () => {
    if (!canRejoin) return;
    setTokenData(null);
    setEndedReason(null);
    setStep("LOBBY");
    // Admission, lock and presence may have changed while we were away.
    fetchMeetJoinInfo(sessionId).then(setJoinInfo).catch(() => {});
  };

  const formatTimer = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  // ─── LOADING ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs font-mono text-gray-400 uppercase tracking-widest animate-pulse">
          Opening meeting room…
        </p>
      </div>
    );
  }

  // ─── ERROR / UNAVAILABLE / NOT JOINABLE ──────────────────────────────────────
  const blocking =
    error || !joinInfo
      ? { title: "Unable to Join Orvix Meet", body: error ?? "This session could not be loaded." }
      : !joinInfo.mediaAvailable
      ? { title: "Live meetings are unavailable", body: joinInfo.unavailableReason ?? "Orvix Meet is not configured on this server." }
      : joinInfo.admission === "ENDED" && step === "LOBBY"
      ? { title: "This session has ended", body: "The meeting for this session is over and can no longer be joined." }
      : joinInfo.admission === "REMOVED" && step === "LOBBY"
      ? { title: "You can't rejoin this meeting", body: "The host removed you from this meeting." }
      : null;

  if (blocking || !joinInfo) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 text-2xl font-mono font-bold">!</div>
        <div className="text-center max-w-md space-y-2">
          <h1 className="text-xl font-bold">{blocking?.title}</h1>
          <p className="text-xs text-gray-400 leading-relaxed">{blocking?.body}</p>
        </div>
        <Link href="/sessions" className="px-6 py-2.5 text-xs font-bold rounded-xl bg-gray-800 hover:bg-gray-700 text-white transition-colors">
          Return to My Sessions
        </Link>
      </div>
    );
  }

  const topicLabel = TOPIC_LABELS[joinInfo.topic] || joinInfo.topic;
  const selfName = joinInfo.participantName;
  const otherName = joinInfo.otherParticipantName;
  const notYetOpen = joinInfo.admission === "NOT_YET_OPEN";

  // ─── LOBBY ────────────────────────────────────────────────────────────────────
  if (effectiveStep === "LOBBY") {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 font-sans">
        <div className="max-w-xl w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 space-y-6 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center space-x-2 bg-indigo-950 border border-indigo-800/50 px-3 py-1 rounded-full text-xs font-mono font-bold text-indigo-300">
              <span>{"// ORVIX MEET LOBBY"}</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">Ready to Join?</h1>
            <p className="text-xs text-gray-400">
              Topic: <strong className="text-white">{topicLabel}</strong> with{" "}
              <strong className="text-indigo-400">{otherName}</strong>
            </p>
          </div>

          {/* Camera Preview */}
          <div className="relative aspect-video bg-gray-950 rounded-2xl border border-gray-800 overflow-hidden flex items-center justify-center">
            <video
              ref={prejoinVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover transform -scale-x-100 ${isCameraOff || cameraStatus !== "CONNECTED" ? "hidden" : "block"}`}
            />
            {(isCameraOff || cameraStatus !== "CONNECTED") && (
              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="w-16 h-16 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 text-xl font-bold font-mono">
                  {selfName.substring(0, 2).toUpperCase()}
                </div>
                <span className="text-xs font-mono text-gray-400">Camera Turned Off</span>
              </div>
            )}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
              <span className="text-xs font-bold text-gray-300 bg-gray-900/80 backdrop-blur-md px-3 py-1 rounded-lg border border-gray-800">
                {selfName} ({joinInfo.participantRole})
              </span>
              <div className="flex items-center space-x-2">
                <button onClick={toggleMic} disabled={micStatus !== "CONNECTED"} aria-label={isMicMuted ? "Unmute microphone" : "Mute microphone"} className={`p-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${isMicMuted ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-gray-800 text-white"}`}>
                  {isMicMuted ? "🎤 Muted" : "🎙️ Mic On"}
                </button>
                <button onClick={toggleCamera} disabled={cameraStatus !== "CONNECTED"} aria-label={isCameraOff ? "Turn camera on" : "Turn camera off"} className={`p-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${isCameraOff ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-gray-800 text-white"}`}>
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
            {micStatus === "CONNECTED" && (
              <div className="col-span-2 space-y-1">
                <div className="flex justify-between text-[10px] text-gray-400"><span>Mic level</span><span>{audioLevel}%</span></div>
                <div className="w-full h-1.5 bg-gray-900 rounded-full overflow-hidden border border-gray-800">
                  <div className="h-full bg-emerald-400 transition-all duration-75" style={{ width: `${isMicMuted ? 0 : audioLevel}%` }} />
                </div>
              </div>
            )}
          </div>

          {deviceError && (
            <div role="status" className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium text-center">
              ⚠️ {deviceError}
            </div>
          )}

          <div className="text-center p-3 rounded-2xl bg-indigo-950/40 border border-indigo-900/50">
            {notYetOpen ? (
              <p className="text-xs font-mono text-gray-400">
                The room opens at {new Date(joinInfo.joinOpensAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}, 15 minutes before the session.
              </p>
            ) : joinInfo.otherParticipantPresent ? (
              <p className="text-xs font-mono text-emerald-400 font-bold flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                {otherName} is already in the meeting.
              </p>
            ) : joinInfo.admission === "WAITING_FOR_HOST" ? (
              <p className="text-xs font-mono text-amber-300">The meeting is locked. Your mentor will admit you.</p>
            ) : (
              <p className="text-xs font-mono text-gray-400">
                {otherName} hasn&apos;t joined yet. You can join and wait in the room.
              </p>
            )}
          </div>

          <button
            onClick={handleJoin}
            disabled={joining || notYetOpen}
            className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-xs tracking-wider uppercase shadow-xl shadow-indigo-600/30 transition-all"
          >
            {joining ? "JOINING…" : notYetOpen ? "NOT OPEN YET" : "JOIN NOW ↗"}
          </button>
        </div>
      </div>
    );
  }

  // ─── WAITING ROOM ─────────────────────────────────────────────────────────────
  if (effectiveStep === "WAITING") {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 text-2xl font-bold font-mono mx-auto animate-pulse">
            ⏳
          </div>
          <div className="space-y-2" role="status" aria-live="polite">
            <h2 className="text-xl font-extrabold text-white">Waiting for your mentor…</h2>
            <p className="text-xs text-gray-400 leading-relaxed">
              The meeting is locked. <strong className="text-indigo-400">{otherName}</strong> can see that you&apos;re waiting and will let you in.
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-gray-950 border border-gray-800 text-[11px] font-mono text-gray-400">
            Topic: <strong className="text-white">{topicLabel}</strong>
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

  // ─── ACTIVE MEETING ROOM ──────────────────────────────────────────────────────
  if (effectiveStep === "ACTIVE" && tokenData) {
    const participantCount = 1 + remoteParticipants.length;
    const localIdentity = tokenData.participantIdentity;
    const activeSpeaker = media.activeSpeakerIds.includes(localIdentity)
      ? "LOCAL"
      : remote && media.activeSpeakerIds.includes(remote.identity)
      ? "REMOTE"
      : null;
    const screenTrack = media.remoteScreen ?? media.localScreen;
    const screenSharerName = media.remoteScreen ? otherName : media.localScreen ? "You" : null;
    const showScreenLayout = Boolean(screenTrack);
    const qualityLabel = connectionState === "RECONNECTING" ? "RECONNECTING" : QUALITY_LABEL[media.quality] ?? "MEASURING";
    const engineerState = hostState?.participants.find((p) => p.role === "ENGINEER");
    const waitingParticipants = isHost
      ? (hostState?.participants ?? [])
          .filter((p) => p.waiting && !p.connected)
          .map((p) => ({ id: p.identity, name: p.name, role: p.role }))
      : [];
    const micLocked = !media.canPublishMic;
    const cameraLocked = !media.canPublishCamera;

    const localTile = (big: boolean) => (
      <>
        {media.localCamera ? (
          <TrackVideo track={media.localCamera} mirror />
        ) : (
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className={`${big ? "w-20 h-20 text-2xl" : "w-10 h-10 text-sm"} rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-extrabold font-mono`}>
              {selfName.substring(0, 2).toUpperCase()}
            </div>
            {big && <span className="text-xs font-mono text-gray-400">{cameraLocked ? "Camera off by host" : "Camera Off"}</span>}
          </div>
        )}
      </>
    );

    const remoteTile = (big: boolean) =>
      isPartnerJoined ? (
        media.remoteCamera ? (
          <TrackVideo track={media.remoteCamera} className="absolute inset-0" />
        ) : (
          <div className="relative z-10 flex flex-col items-center space-y-2">
            <div className={`${big ? "w-24 h-24 text-3xl" : "w-10 h-10 text-sm"} rounded-full bg-indigo-600/20 border-2 border-indigo-500 flex items-center justify-center text-indigo-300 font-black font-mono`}>
              {otherName.substring(0, 2).toUpperCase()}
            </div>
            {big && <h3 className="text-base font-bold text-white">{otherName}</h3>}
            {big && <p className="text-xs text-gray-400 font-mono">Camera off</p>}
          </div>
        )
      ) : (
        <>
          <div className="w-20 h-20 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-gray-400 text-3xl animate-pulse">👤</div>
          {big && (
            <div className="space-y-2 max-w-sm">
              <h3 className="text-base font-bold text-white">Waiting for {otherName}…</h3>
              <p className="text-xs text-gray-400 leading-relaxed font-mono">They will appear here as soon as they join.</p>
            </div>
          )}
        </>
      );

    return (
      <div className="min-h-screen bg-gray-950 text-white flex flex-col font-sans select-none relative">
        {/* Remote audio (attached to the real LiveKit track) */}
        <TrackAudio track={media.remoteMicrophone} sinkId={selectedSpeakerId || undefined} />

        {/* Connection banners */}
        {connectionState === "RECONNECTING" && (
          <div role="status" className="bg-amber-600/90 text-white px-6 py-2 text-xs font-mono font-bold text-center animate-pulse">
            🔄 Reconnecting to meeting…
          </div>
        )}
        {connectionState === "FAILED" && (
          <div role="alert" className="bg-red-600/90 text-white px-6 py-2 text-xs font-mono font-bold text-center flex items-center justify-center gap-3">
            <span>⚠ {media.connectionError ?? "Connection failed."}</span>
            <button onClick={() => { setStep("LOBBY"); setTokenData(null); }} className="px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30">Back to lobby</button>
          </div>
        )}
        {media.audioBlocked && (
          <div className="bg-indigo-600/90 text-white px-6 py-2 text-xs font-mono font-bold text-center flex items-center justify-center gap-3">
            <span>🔈 Your browser blocked meeting audio.</span>
            <button onClick={() => media.startAudio()} className="px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30">Enable audio</button>
          </div>
        )}
        {media.mediaError && (
          <div role="status" className="bg-amber-950/80 border-b border-amber-700/50 text-amber-200 px-6 py-2 text-xs font-mono text-center">
            ⚠️ {media.mediaError}
          </div>
        )}

        {/* Device Settings Modal */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="meet-settings-title">
            <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 max-w-md w-full space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                <h3 id="meet-settings-title" className="text-sm font-extrabold font-mono text-white uppercase tracking-wider">⚙️ Media Settings</h3>
                <button onClick={() => setShowSettingsModal(false)} className="text-gray-400 hover:text-white text-xs font-mono">✕ CLOSE</button>
              </div>
              <div className="space-y-4 text-xs font-mono">
                <div className="space-y-2">
                  <label htmlFor="meet-mic" className="text-gray-400 font-bold block">Microphone</label>
                  <select id="meet-mic" value={selectedMicId} onChange={(e) => handleMicChange(e.target.value)} className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    {audioInputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
                  </select>
                </div>
                <div className="space-y-2 pt-2">
                  <label htmlFor="meet-cam" className="text-gray-400 font-bold block">Camera</label>
                  <select id="meet-cam" value={selectedCamId} onChange={(e) => handleCamChange(e.target.value)} className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    {videoInputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
                  </select>
                </div>
                <div className="space-y-2 pt-2">
                  <label htmlFor="meet-speaker" className="text-gray-400 font-bold block">Speaker / Output</label>
                  <select id="meet-speaker" value={selectedSpeakerId} onChange={(e) => handleSpeakerChange(e.target.value)} className="w-full bg-gray-950 border border-gray-800 rounded-xl p-3 text-white text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                    {audioOutputs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Speaker ${i + 1}`}</option>)}
                  </select>
                </div>
              </div>
              <button onClick={() => setShowSettingsModal(false)} className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase font-mono tracking-wider">Done</button>
            </div>
          </div>
        )}

        {/* Header */}
        <header className="h-16 px-6 border-b border-gray-800 bg-gray-900/90 backdrop-blur-md flex items-center justify-between z-20">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 font-mono">
              <span className="text-indigo-400 font-extrabold">{"//"}</span>
              <span className="text-sm font-black tracking-wider uppercase text-white">ORVIX MEET</span>
            </div>
            <span className="text-gray-700">|</span>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold uppercase bg-indigo-950 text-indigo-300 border border-indigo-800/50">
                {topicLabel}
              </span>
              <span className="text-xs font-mono text-indigo-400 font-bold bg-gray-800 px-2.5 py-0.5 rounded-md" aria-label="Time in meeting">
                ⏱ {formatTimer(elapsedSeconds)}
              </span>
              {meetLocked && <span className="text-[11px] font-mono text-amber-300">🔒 Locked</span>}
            </div>
          </div>
          <div
            className={`flex items-center space-x-2 px-3 py-1 rounded-full text-[11px] font-mono font-semibold border ${
              qualityLabel === "EXCELLENT" ? "bg-emerald-950/60 border-emerald-800/50 text-emerald-400"
              : qualityLabel === "GOOD" || qualityLabel === "MEASURING" ? "bg-indigo-950/60 border-indigo-800/50 text-indigo-400"
              : "bg-amber-950/60 border-amber-800/50 text-amber-400"
            }`}
            title="Connection quality reported by the meeting server"
          >
            <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
            <span>{qualityLabel}</span>
          </div>
        </header>

        {/* Screen share banner */}
        {showScreenLayout && (
          <div className="bg-indigo-600/90 text-white px-6 py-2 border-b border-indigo-500/50 flex items-center justify-between text-xs font-mono font-bold">
            <div className="flex items-center space-x-2">
              <span className="animate-pulse">🖥️</span>
              <span>{screenSharerName === "You" ? "You are sharing your screen" : `${screenSharerName} is sharing their screen`}</span>
            </div>
            {media.screenSharing && (
              <button onClick={toggleScreenShare} className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] uppercase font-bold">
                Stop Sharing
              </button>
            )}
          </div>
        )}

        {/* Main content */}
        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 p-6 flex flex-col justify-center max-w-7xl mx-auto w-full">

            {/* SCREEN SHARE LAYOUT */}
            {showScreenLayout ? (
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
                <div className="lg:col-span-3 aspect-video bg-gray-900 rounded-3xl border-2 border-indigo-500/50 overflow-hidden shadow-2xl relative flex items-center justify-center">
                  <TrackVideo track={screenTrack} contain />
                  <div className="absolute top-4 left-4 bg-gray-950/80 backdrop-blur-md px-3 py-1 rounded-xl border border-gray-800 text-xs font-mono font-bold text-indigo-300">
                    🖥️ {screenSharerName === "You" ? "Your" : `${screenSharerName}'s`} Screen
                  </div>
                </div>
                <div className="lg:col-span-1 space-y-4">
                  <div className="aspect-video bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative flex items-center justify-center">
                    {localTile(false)}
                    <div className="absolute bottom-2 left-2 bg-gray-950/80 px-2 py-0.5 rounded text-[10px] font-mono text-white">You</div>
                  </div>
                  <div className="aspect-video bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative flex items-center justify-center text-center p-4">
                    {remoteTile(false)}
                  </div>
                </div>
              </div>

            ) : layoutMode === "SPEAKER" || pinnedParticipant ? (
              /* SPEAKER / PINNED LAYOUT */
              <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
                <div className="lg:col-span-3 aspect-video bg-gray-900 rounded-3xl border-2 border-indigo-500/40 overflow-hidden shadow-2xl relative flex items-center justify-center">
                  {pinnedParticipant === "LOCAL" || (activeSpeaker === "LOCAL" && !pinnedParticipant) ? localTile(true) : remoteTile(true)}
                  <div className="absolute top-4 left-4 bg-indigo-600/90 text-white px-3 py-1 rounded-xl text-xs font-mono font-bold">
                    📌 {pinnedParticipant ? "Pinned" : "Active Speaker"}
                  </div>
                </div>
                <div className="lg:col-span-1 aspect-video bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative flex items-center justify-center">
                  {pinnedParticipant === "LOCAL" || (activeSpeaker === "LOCAL" && !pinnedParticipant) ? remoteTile(false) : localTile(false)}
                  <button onClick={() => { setPinnedParticipant(null); setLayoutMode("GRID"); }} className="absolute bottom-2 text-[10px] font-mono text-indigo-400 hover:underline">Reset View</button>
                </div>
              </div>

            ) : (
              /* GRID LAYOUT */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* Local tile */}
                <div className={`relative aspect-video bg-gray-900 rounded-3xl border transition-all duration-300 overflow-hidden shadow-2xl flex items-center justify-center ${activeSpeaker === "LOCAL" ? "border-2 border-emerald-400 ring-4 ring-emerald-500/20" : "border-gray-800"}`}>
                  {localTile(true)}
                  {activeSpeaker === "LOCAL" && !handRaised && (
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
                      <span>{selfName} (You)</span>
                      <span className="text-[10px] text-indigo-400 uppercase font-mono">[{tokenData.participantRole}]</span>
                    </div>
                    {micOff && <div className="bg-red-500/90 text-white px-2.5 py-1 rounded-lg text-xs font-mono font-bold">🎤 {micLocked ? "MUTED BY HOST" : "MUTED"}</div>}
                  </div>
                </div>

                {/* Remote tile */}
                <div className={`relative aspect-video bg-gray-900 rounded-3xl border transition-all duration-300 overflow-hidden shadow-2xl flex flex-col items-center justify-center text-center p-8 space-y-4 ${activeSpeaker === "REMOTE" ? "border-2 border-emerald-400 ring-4 ring-emerald-500/20" : "border-gray-800"}`}>
                  {remoteTile(true)}
                  {isPartnerJoined && (
                    <>
                      {activeSpeaker === "REMOTE" && !partnerHandRaised && (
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
                      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between z-20">
                        <div className="bg-gray-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-gray-800 text-xs font-bold text-gray-300">
                          <span>{otherName}</span>
                          <span className="text-[10px] text-indigo-400 uppercase font-mono ml-2">[{tokenData.otherParticipantRole}]</span>
                        </div>
                        {media.remoteMicMuted && <div className="bg-red-500/90 text-white px-2.5 py-1 rounded-lg text-xs font-mono font-bold">🎤 MUTED</div>}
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
              localParticipant={room?.localParticipant ?? null}
              localName={selfName}
              remoteParticipants={remoteParticipants}
              otherParticipantName={otherName}
              handRaised={handRaised}
              partnerHandRaised={partnerHandRaised}
              isScreenSharing={media.screenSharing}
              onClose={() => setShowPeoplePanel(false)}
              isHost={isHost}
              isMeetingLocked={meetLocked}
              onToggleLockMeeting={handleToggleLockMeeting}
              onMuteParticipant={handleMuteParticipant}
              onAllowMicrophone={handleAllowMicrophone}
              onDisableCamera={handleDisableCamera}
              onAllowCamera={handleAllowCamera}
              onRemoveParticipant={handleRemoveParticipant}
              onAdmitParticipant={handleAdmitParticipant}
              onRejectParticipant={handleRejectParticipant}
              remoteRestrictions={{ muted: engineerState?.muted ?? false, cameraDisabled: engineerState?.cameraDisabled ?? false }}
              localRestricted={{ mic: micLocked, camera: cameraLocked }}
              waitingParticipants={waitingParticipants}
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
              onClose={() => { setShowChat(false); markChatSeen(); }}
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
          {showWorkspacePanel && (
            <WorkspacePanel
              sessionId={sessionId}
              isMentor={isHost}
              onClose={() => setShowWorkspacePanel(false)}
              onNotifyPeerWorkspaceUpdate={handleNotifyPeerWorkspaceUpdate}
              refreshRef={onWorkspaceUpdatedRef}
            />
          )}
        </div>

        {/* Host leave / end modal */}
        {showEndConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="meet-end-title">
            <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 max-w-md w-full space-y-6 shadow-2xl text-center font-sans">
              <div className="w-12 h-12 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-400 text-xl font-bold font-mono mx-auto">
                ⚠️
              </div>
              <div className="space-y-2">
                <h3 id="meet-end-title" className="text-lg font-black text-white">End meeting for everyone?</h3>
                <p className="text-xs text-gray-400 leading-relaxed font-mono">
                  Ending disconnects everyone and marks the session as completed. If you only leave, the meeting stays open and you can rejoin.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch gap-3 font-mono text-xs">
                <button onClick={() => setShowEndConfirmModal(false)} className="flex-1 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-bold transition">
                  Cancel
                </button>
                <button onClick={leaveMeeting} className="flex-1 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-white font-bold transition">
                  Leave
                </button>
                <button onClick={handleEndForEveryone} className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow-lg shadow-rose-600/30 transition">
                  End Meeting
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toolbar */}
        <MeetToolbar
          isMicMuted={micOff}
          isCameraOff={camOff}
          isScreenSharing={media.screenSharing}
          micLocked={micLocked}
          cameraLocked={cameraLocked}
          showChat={showChat}
          showPeoplePanel={showPeoplePanel}
          showEngineeringPanel={showEngineeringPanel}
          showWorkspacePanel={showWorkspacePanel}
          showReactionBar={showReactionBar}
          handRaised={handRaised}
          isFullscreen={isFullscreen}
          layoutMode={showScreenLayout ? "SCREEN_SHARE" : layoutMode}
          unreadCount={unread}
          participantCount={participantCount}
          onToggleMic={toggleMic}
          onToggleCamera={toggleCamera}
          onToggleScreenShare={toggleScreenShare}
          onToggleChat={() => {
            markChatSeen();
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

  // ─── ENDED ────────────────────────────────────────────────────────────────────
  const endedCopy: Record<EndedReason, { icon: string; title: string; body: string }> = {
    LEFT: { icon: "✓", title: "YOU LEFT THE MEETING", body: `You left your Orvix Meet session with ${otherName}. You can rejoin while the session is active.` },
    REMOVED: { icon: "🚫", title: "REMOVED FROM MEETING", body: "The host removed you from this meeting. You can't rejoin it." },
    REJECTED: { icon: "🚫", title: "ADMISSION DENIED", body: "The host did not admit you to this meeting." },
    MEETING_ENDED: { icon: "✓", title: "MEETING ENDED", body: "The meeting has ended for everyone and the session is complete." },
    CONNECTION_LOST: { icon: "⚠", title: "CONNECTION LOST", body: "You were disconnected from the meeting server. Rejoin to continue." },
    OTHER_TAB: { icon: "⚠", title: "JOINED ELSEWHERE", body: "You joined this meeting from another tab or device, so this one was disconnected." },
  };
  const copy = endedCopy[effectiveEndedReason ?? "LEFT"];

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-2xl font-mono font-bold mx-auto">
          {copy.icon}
        </div>
        <div className="space-y-2" role="status">
          <h1 className="text-2xl font-black tracking-tight">{copy.title}</h1>
          <p className="text-xs text-gray-400 leading-relaxed">{copy.body}</p>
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
