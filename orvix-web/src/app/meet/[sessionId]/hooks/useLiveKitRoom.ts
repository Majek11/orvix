"use client";

import { useEffect, useRef, useState, useCallback, RefObject } from "react";
import {
  Room,
  RoomEvent,
  ConnectionState,
  RemoteParticipant,
  LocalParticipant,
  Track,
  RoomOptions,
} from "livekit-client";

export type MeetConnectionState =
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "RECONNECTING"
  | "FAILED";

export interface UseLiveKitRoomResult {
  room: Room | null;
  localParticipant: LocalParticipant | null;
  remoteParticipants: RemoteParticipant[];
  connectionState: MeetConnectionState;
  isConnected: boolean;
  remoteVideoRef: RefObject<HTMLVideoElement | null>;
  remoteAudioRef: RefObject<HTMLAudioElement | null>;
}

const ROOM_OPTIONS: RoomOptions = {
  adaptiveStream: true,
  dynacast: true,
  audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true },
};

export function useLiveKitRoom(
  serverUrl: string | null,
  token: string | null,
  active: boolean,
  localStream: MediaStream | null
): UseLiveKitRoomResult {
  // room is state so consumers re-render when it becomes available
  const [room, setRoom] = useState<Room | null>(null);
  const [connectionState, setConnectionState] = useState<MeetConnectionState>("DISCONNECTED");
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);
  const [localParticipant, setLocalParticipant] = useState<LocalParticipant | null>(null);

  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const attachTrack = useCallback((track: Track) => {
    if (track.kind === Track.Kind.Video && remoteVideoRef.current) {
      track.attach(remoteVideoRef.current);
    } else if (track.kind === Track.Kind.Audio && remoteAudioRef.current) {
      track.attach(remoteAudioRef.current);
    }
  }, []);

  useEffect(() => {
    if (!active || !serverUrl || !token) return;

    const newRoom = new Room(ROOM_OPTIONS);

    const updateParticipants = () =>
      setRemoteParticipants(Array.from(newRoom.remoteParticipants.values()));

    const onStateChange = (state: ConnectionState) => {
      const map: Partial<Record<ConnectionState, MeetConnectionState>> = {
        [ConnectionState.Disconnected]: "DISCONNECTED",
        [ConnectionState.Connecting]: "CONNECTING",
        [ConnectionState.Connected]: "CONNECTED",
        [ConnectionState.Reconnecting]: "RECONNECTING",
      };
      setConnectionState(map[state] ?? "DISCONNECTED");
    };

    newRoom
      .on(RoomEvent.ConnectionStateChanged, onStateChange)
      .on(RoomEvent.ParticipantConnected, updateParticipants)
      .on(RoomEvent.ParticipantDisconnected, updateParticipants)
      .on(RoomEvent.TrackSubscribed, attachTrack);

    setRoom(newRoom);

    newRoom
      .connect(serverUrl, token)
      .then(async () => {
        setLocalParticipant(newRoom.localParticipant);
        updateParticipants();

        // Publish local media tracks so the remote participant can see/hear us
        if (localStream) {
          const videoTrack = localStream.getVideoTracks()[0];
          const audioTrack = localStream.getAudioTracks()[0];
          if (videoTrack) {
            try { await newRoom.localParticipant.publishTrack(videoTrack); } catch (e) {
              console.warn("[LiveKit] Could not publish video track:", e);
            }
          }
          if (audioTrack) {
            try { await newRoom.localParticipant.publishTrack(audioTrack); } catch (e) {
              console.warn("[LiveKit] Could not publish audio track:", e);
            }
          }
        }

        // Attach any already-subscribed tracks (join-after-publish race guard)
        newRoom.remoteParticipants.forEach((p) => {
          p.trackPublications.forEach((pub) => {
            if (pub.track && pub.isSubscribed) attachTrack(pub.track);
          });
        });
      })
      .catch((err) => {
        console.error("[LiveKit] Connection failed:", err);
        setConnectionState("FAILED");
      });

    return () => {
      newRoom
        .off(RoomEvent.ConnectionStateChanged, onStateChange)
        .off(RoomEvent.ParticipantConnected, updateParticipants)
        .off(RoomEvent.ParticipantDisconnected, updateParticipants)
        .off(RoomEvent.TrackSubscribed, attachTrack);
      newRoom.disconnect();
      setRoom(null);
      setConnectionState("DISCONNECTED");
      setRemoteParticipants([]);
      setLocalParticipant(null);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, serverUrl, token]);

  return {
    room,
    localParticipant,
    remoteParticipants,
    connectionState,
    isConnected: connectionState === "CONNECTED",
    remoteVideoRef,
    remoteAudioRef,
  };
}
