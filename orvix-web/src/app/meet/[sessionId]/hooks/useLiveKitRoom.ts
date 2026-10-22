"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  ConnectionQuality,
  ConnectionState,
  DisconnectReason,
  LocalTrack,
  MediaDeviceFailure,
  RemoteParticipant,
  RemoteTrack,
  Room,
  RoomEvent,
  RoomOptions,
  Track,
} from "livekit-client";

export type MeetConnectionState =
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "RECONNECTING"
  | "FAILED";

export interface LiveKitJoinOptions {
  micEnabled: boolean;
  cameraEnabled: boolean;
  micDeviceId?: string;
  cameraDeviceId?: string;
}

export interface UseLiveKitRoomResult {
  room: Room | null;
  connectionState: MeetConnectionState;
  /** Why the server ended our connection (removed, room deleted, ...); null while connected. */
  disconnectReason: DisconnectReason | null;
  connectionError: string | null;
  quality: ConnectionQuality;
  remoteParticipants: RemoteParticipant[];
  remote: RemoteParticipant | null;
  remoteCamera: RemoteTrack | undefined;
  remoteMicrophone: RemoteTrack | undefined;
  remoteScreen: RemoteTrack | undefined;
  remoteMicMuted: boolean;
  remoteCameraOff: boolean;
  localCamera: LocalTrack | undefined;
  localScreen: LocalTrack | undefined;
  micEnabled: boolean;
  cameraEnabled: boolean;
  screenSharing: boolean;
  /** What the server currently lets us publish (host restrictions are enforced here). */
  canPublishMic: boolean;
  canPublishCamera: boolean;
  activeSpeakerIds: string[];
  /** The browser blocked audio playback until the user interacts with the page. */
  audioBlocked: boolean;
  mediaError: string | null;
  setMicEnabled: (enabled: boolean) => Promise<void>;
  setCameraEnabled: (enabled: boolean) => Promise<void>;
  setScreenShareEnabled: (enabled: boolean) => Promise<void>;
  switchDevice: (kind: MediaDeviceKind, deviceId: string) => Promise<void>;
  startAudio: () => Promise<void>;
  leave: () => Promise<void>;
}

const ROOM_OPTIONS: RoomOptions = {
  adaptiveStream: true,
  dynacast: true,
  audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
};

function describeMediaError(error: Error): string {
  const failure = MediaDeviceFailure.getFailure(error);
  switch (failure) {
    case MediaDeviceFailure.PermissionDenied:
      return "Camera or microphone permission was denied. Allow access in your browser settings.";
    case MediaDeviceFailure.NotFound:
      return "No camera or microphone was found.";
    case MediaDeviceFailure.DeviceInUse:
      return "Your camera or microphone is being used by another application.";
    default:
      return "Your camera or microphone could not be started.";
  }
}

function canPublish(room: Room | null, source: "microphone" | "camera"): boolean {
  const permissions = room?.localParticipant.permissions;
  if (!permissions) return true;
  if (!permissions.canPublish) return false;
  const sources = permissions.canPublishSources;
  if (!sources || sources.length === 0) return true;
  // TrackSource enum values: CAMERA = 1, MICROPHONE = 2
  return sources.includes(source === "camera" ? 1 : 2);
}

/**
 * Connects to the LiveKit room with a server-issued token and publishes the local microphone and
 * camera through LiveKit (with proper track sources, so server-side publish restrictions apply).
 * State is read from the Room on every render; room events bump a counter to re-render.
 */
export function useLiveKitRoom(
  serverUrl: string | null,
  token: string | null,
  active: boolean,
  joinOptions: LiveKitJoinOptions
): UseLiveKitRoomResult {
  const [room, setRoom] = useState<Room | null>(null);
  const [connectionState, setConnectionState] = useState<MeetConnectionState>("DISCONNECTED");
  const [disconnectReason, setDisconnectReason] = useState<DisconnectReason | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [quality, setQuality] = useState<ConnectionQuality>(ConnectionQuality.Unknown);
  const [activeSpeakerIds, setActiveSpeakerIds] = useState<string[]>([]);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [, bump] = useReducer((n: number) => n + 1, 0);

  // Read once at connect time; later changes go through setMicEnabled / switchDevice.
  const joinOptionsRef = useRef(joinOptions);
  useEffect(() => {
    joinOptionsRef.current = joinOptions;
  });

  useEffect(() => {
    if (!active || !serverUrl || !token) return;

    const newRoom = new Room(ROOM_OPTIONS);
    let cancelled = false;

    const onState = (state: ConnectionState) => {
      const map: Partial<Record<ConnectionState, MeetConnectionState>> = {
        [ConnectionState.Disconnected]: "DISCONNECTED",
        [ConnectionState.Connecting]: "CONNECTING",
        [ConnectionState.Connected]: "CONNECTED",
        [ConnectionState.Reconnecting]: "RECONNECTING",
        [ConnectionState.SignalReconnecting]: "RECONNECTING",
      };
      setConnectionState(map[state] ?? "DISCONNECTED");
    };
    const onDisconnected = (reason?: DisconnectReason) => {
      if (reason !== undefined && reason !== DisconnectReason.CLIENT_INITIATED) {
        setDisconnectReason(reason);
      }
      bump();
    };
    const onQuality = (q: ConnectionQuality, participant: { identity: string }) => {
      if (participant.identity === newRoom.localParticipant.identity) setQuality(q);
      bump();
    };
    const onSpeakers = (speakers: { identity: string }[]) =>
      setActiveSpeakerIds(speakers.map((s) => s.identity));
    const onAudioPlayback = () => setAudioBlocked(!newRoom.canPlaybackAudio);
    const onMediaError = (e: Error) => setMediaError(describeMediaError(e));

    newRoom
      .on(RoomEvent.ConnectionStateChanged, onState)
      .on(RoomEvent.Disconnected, onDisconnected)
      .on(RoomEvent.ConnectionQualityChanged, onQuality)
      .on(RoomEvent.ActiveSpeakersChanged, onSpeakers)
      .on(RoomEvent.AudioPlaybackStatusChanged, onAudioPlayback)
      .on(RoomEvent.MediaDevicesError, onMediaError)
      .on(RoomEvent.ParticipantConnected, bump)
      .on(RoomEvent.ParticipantDisconnected, bump)
      .on(RoomEvent.TrackSubscribed, bump)
      .on(RoomEvent.TrackUnsubscribed, bump)
      .on(RoomEvent.TrackMuted, bump)
      .on(RoomEvent.TrackUnmuted, bump)
      .on(RoomEvent.LocalTrackPublished, bump)
      .on(RoomEvent.LocalTrackUnpublished, bump)
      .on(RoomEvent.ParticipantPermissionsChanged, bump)
      .on(RoomEvent.RoomMetadataChanged, bump);

    newRoom
      .connect(serverUrl, token)
      .then(async () => {
        if (cancelled) return;
        setRoom(newRoom);
        setAudioBlocked(!newRoom.canPlaybackAudio);
        const opts = joinOptionsRef.current;
        const lp = newRoom.localParticipant;
        // Publish through LiveKit so tracks carry their source and server restrictions apply.
        if (opts.micEnabled && canPublish(newRoom, "microphone")) {
          await lp
            .setMicrophoneEnabled(true, opts.micDeviceId ? { deviceId: opts.micDeviceId } : undefined)
            .catch((e: Error) => setMediaError(describeMediaError(e)));
        }
        if (opts.cameraEnabled && canPublish(newRoom, "camera")) {
          await lp
            .setCameraEnabled(true, opts.cameraDeviceId ? { deviceId: opts.cameraDeviceId } : undefined)
            .catch((e: Error) => setMediaError(describeMediaError(e)));
        }
        bump();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error("[LiveKit] Connection failed:", err);
        setConnectionError(
          "Could not connect to the meeting server. Check your connection and try rejoining."
        );
        setConnectionState("FAILED");
      });

    return () => {
      cancelled = true;
      newRoom.removeAllListeners();
      newRoom.disconnect();
      setRoom(null);
      setConnectionState("DISCONNECTED");
      setActiveSpeakerIds([]);
      setQuality(ConnectionQuality.Unknown);
    };
  }, [active, serverUrl, token]);

  const setMicEnabled = useCallback(
    async (enabled: boolean) => {
      if (!room) return;
      try {
        await room.localParticipant.setMicrophoneEnabled(enabled);
      } catch (e) {
        setMediaError(describeMediaError(e as Error));
      }
      bump();
    },
    [room]
  );

  const setCameraEnabled = useCallback(
    async (enabled: boolean) => {
      if (!room) return;
      try {
        await room.localParticipant.setCameraEnabled(enabled);
      } catch (e) {
        setMediaError(describeMediaError(e as Error));
      }
      bump();
    },
    [room]
  );

  const setScreenShareEnabled = useCallback(
    async (enabled: boolean) => {
      if (!room) return;
      try {
        await room.localParticipant.setScreenShareEnabled(enabled, { audio: false });
      } catch (e) {
        // The user cancelling the browser's picker is not an error worth showing.
        if ((e as Error)?.name !== "NotAllowedError") {
          setMediaError("Screen sharing could not be started.");
        }
      }
      bump();
    },
    [room]
  );

  const switchDevice = useCallback(
    async (kind: MediaDeviceKind, deviceId: string) => {
      if (!room) return;
      try {
        await room.switchActiveDevice(kind, deviceId);
      } catch (e) {
        setMediaError(describeMediaError(e as Error));
      }
    },
    [room]
  );

  const startAudio = useCallback(async () => {
    if (!room) return;
    await room.startAudio();
    setAudioBlocked(!room.canPlaybackAudio);
  }, [room]);

  const leave = useCallback(async () => {
    await room?.disconnect();
  }, [room]);

  // Derived state, read from the Room on each render.
  const remoteParticipants = room ? Array.from(room.remoteParticipants.values()) : [];
  const remote = remoteParticipants[0] ?? null;
  const lp = room?.localParticipant;
  const remoteCamPub = remote?.getTrackPublication(Track.Source.Camera);
  const remoteMicPub = remote?.getTrackPublication(Track.Source.Microphone);
  const remoteScreenPub = remote?.getTrackPublication(Track.Source.ScreenShare);
  const localCamPub = lp?.getTrackPublication(Track.Source.Camera);
  const localScreenPub = lp?.getTrackPublication(Track.Source.ScreenShare);

  return {
    room,
    connectionState,
    disconnectReason,
    connectionError,
    quality,
    remoteParticipants,
    remote,
    remoteCamera: remoteCamPub?.isSubscribed && !remoteCamPub.isMuted ? remoteCamPub.track : undefined,
    remoteMicrophone: remoteMicPub?.isSubscribed ? remoteMicPub.track : undefined,
    remoteScreen: remoteScreenPub?.isSubscribed ? remoteScreenPub.track : undefined,
    remoteMicMuted: !remoteMicPub || remoteMicPub.isMuted,
    remoteCameraOff: !remoteCamPub || remoteCamPub.isMuted,
    localCamera: localCamPub && !localCamPub.isMuted ? localCamPub.track : undefined,
    localScreen: localScreenPub?.track,
    micEnabled: lp?.isMicrophoneEnabled ?? false,
    cameraEnabled: lp?.isCameraEnabled ?? false,
    screenSharing: lp?.isScreenShareEnabled ?? false,
    canPublishMic: canPublish(room, "microphone"),
    canPublishCamera: canPublish(room, "camera"),
    activeSpeakerIds,
    audioBlocked,
    mediaError,
    setMicEnabled,
    setCameraEnabled,
    setScreenShareEnabled,
    switchDevice,
    startAudio,
    leave,
  };
}
