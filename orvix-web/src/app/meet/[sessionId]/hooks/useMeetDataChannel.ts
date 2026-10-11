"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import React from "react";
import { Room, RoomEvent, RemoteParticipant } from "livekit-client";

import { ChatMessage, FloatingReaction } from "../types";

// ─── Validated emoji whitelist ─────────────────────────────────────────────
export const ALLOWED_REACTIONS = ["👍", "❤️", "😂", "🔥", "🎉", "👏"] as const;
export type AllowedReaction = (typeof ALLOWED_REACTIONS)[number];

const MAX_MESSAGE_LENGTH = 1000;
const RATE_LIMIT_COUNT = 10;
const RATE_LIMIT_WINDOW_MS = 10_000;

// ─── Realtime event envelope ────────────────────────────────────────────────
export type MeetDataEvent =
  | { type: "CHAT_MESSAGE"; payload: { messageId: string; text: string; sentAt: string } }
  | { type: "REACTION"; payload: { reactionId: string; emoji: string } }
  | { type: "HAND_STATE"; payload: { raised: boolean } }
  | { type: "PARTICIPANT_ADMITTED"; payload: { targetId: string } }
  | { type: "PARTICIPANT_REJECTED"; payload: { targetId: string } }
  | { type: "PARTICIPANT_MUTED"; payload: { targetId: string } }
  | { type: "PARTICIPANT_CAMERA_DISABLED"; payload: { targetId: string } }
  | { type: "PARTICIPANT_REMOVED"; payload: { targetId: string } }
  | { type: "MEETING_LOCKED"; payload: { locked: boolean } }
  | { type: "MEETING_ENDED"; payload: Record<string, never> }
  | { type: "WORKSPACE_UPDATED"; payload: Record<string, never> };

export interface UseMeetDataChannelResult {
  messages: ChatMessage[];
  sendMessage: (text: string) => void;
  floatingReactions: FloatingReaction[];
  sendReaction: (emoji: string) => void;
  partnerHandRaised: boolean;
  handRaised: boolean;
  toggleHand: () => void;
  rateLimitExceeded: boolean;
  // Host governance state & events
  isMeetingLocked: boolean;
  wasAdmitted: boolean;
  wasRejected: boolean;
  hostMuted: boolean;
  hostCameraDisabled: boolean;
  wasRemoved: boolean;
  isMeetingEnded: boolean;
  publishHostEvent: (event: MeetDataEvent) => void;
  clearHostMute: () => void;
  clearHostCameraDisable: () => void;
  // Workspace
  onWorkspaceUpdatedRef: React.MutableRefObject<(() => void) | null>;
}

function parseMetadata(raw: string | undefined): { role?: string; sessionId?: string } {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function useMeetDataChannel(
  room: Room | null,
  localParticipantName: string,
  localParticipantRole: string,
  otherParticipantName: string,
  triggerToast: (msg: string) => void,
  showChat: boolean
): UseMeetDataChannelResult {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [handRaised, setHandRaised] = useState(false);
  const [partnerHandRaised, setPartnerHandRaised] = useState(false);
  const [rateLimitExceeded, setRateLimitExceeded] = useState(false);

  // Host governance state
  const [isMeetingLocked, setIsMeetingLocked] = useState(false);
  const [wasAdmitted, setWasAdmitted] = useState(false);
  const [wasRejected, setWasRejected] = useState(false);
  const [hostMuted, setHostMuted] = useState(false);
  const [hostCameraDisabled, setHostCameraDisabled] = useState(false);
  const [wasRemoved, setWasRemoved] = useState(false);
  const [isMeetingEnded, setIsMeetingEnded] = useState(false);

  // Workspace updated callback — caller registers via ref
  const onWorkspaceUpdatedRef = useRef<(() => void) | null>(null);

  // Track seen message IDs to prevent duplicates
  const seenMessageIds = useRef<Set<string>>(new Set());
  // Rate limit: timestamps of recent sends
  const recentSendTimes = useRef<number[]>([]);

  const spawnReaction = useCallback((emoji: string, senderId: "LOCAL" | "REMOTE") => {
    const reaction: FloatingReaction = {
      id: `${senderId}-${Date.now()}-${Math.random()}`,
      emoji,
      senderId,
      tileX: 25 + Math.random() * 50,
    };
    setFloatingReactions((prev) => [...prev, reaction]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 2500);
  }, []);

  const isRateLimited = useCallback((): boolean => {
    const now = Date.now();
    recentSendTimes.current = recentSendTimes.current.filter(
      (t) => now - t < RATE_LIMIT_WINDOW_MS
    );
    return recentSendTimes.current.length >= RATE_LIMIT_COUNT;
  }, []);

  const recordSend = useCallback(() => {
    recentSendTimes.current.push(Date.now());
  }, []);

  const publishEvent = useCallback(
    (event: MeetDataEvent) => {
      if (!room || !room.localParticipant) return;
      try {
        const encoded = new TextEncoder().encode(JSON.stringify(event));
        room.localParticipant.publishData(encoded, { reliable: true });
      } catch (err) {
        console.error("[MeetDataChannel] Failed to publish event:", err);
      }
    },
    [room]
  );

  const sendMessage = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      if (text.length > MAX_MESSAGE_LENGTH) {
        triggerToast(`Message too long (max ${MAX_MESSAGE_LENGTH} characters).`);
        return;
      }
      if (isRateLimited()) {
        setRateLimitExceeded(true);
        triggerToast("Sending too fast — slow down a little.");
        setTimeout(() => setRateLimitExceeded(false), RATE_LIMIT_WINDOW_MS);
        return;
      }
      recordSend();

      const messageId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const sentAt = new Date().toISOString();

      // Append locally immediately
      const localMsg: ChatMessage = {
        id: messageId,
        senderId: "LOCAL",
        senderName: localParticipantName,
        senderRole: localParticipantRole,
        text,
        timestamp: new Date(sentAt),
      };
      seenMessageIds.current.add(messageId);
      setMessages((prev) => [...prev, localMsg]);

      publishEvent({ type: "CHAT_MESSAGE", payload: { messageId, text, sentAt } });
    },
    [isRateLimited, localParticipantName, localParticipantRole, publishEvent, recordSend, triggerToast]
  );

  const sendReaction = useCallback(
    (emoji: string) => {
      if (!(ALLOWED_REACTIONS as readonly string[]).includes(emoji)) return;
      if (isRateLimited()) {
        setRateLimitExceeded(true);
        triggerToast("Sending too fast — slow down a little.");
        setTimeout(() => setRateLimitExceeded(false), RATE_LIMIT_WINDOW_MS);
        return;
      }
      recordSend();
      const reactionId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      spawnReaction(emoji, "LOCAL");
      publishEvent({ type: "REACTION", payload: { reactionId, emoji } });
    },
    [isRateLimited, publishEvent, recordSend, spawnReaction, triggerToast]
  );

  const toggleHand = useCallback(() => {
    const next = !handRaised;
    setHandRaised(next);
    publishEvent({ type: "HAND_STATE", payload: { raised: next } });
    triggerToast(next ? "You raised your hand ✋" : "Hand lowered");
  }, [handRaised, publishEvent, triggerToast]);

  // Register DataReceived listener — single registration, cleaned up on unmount/room change
  useEffect(() => {
    if (!room) return;

    const onDataReceived = (
      payload: Uint8Array,
      participant: RemoteParticipant | undefined,
      _kind?: unknown,
      _topic?: string
    ) => {
      let event: MeetDataEvent;
      try {
        event = JSON.parse(new TextDecoder().decode(payload)) as MeetDataEvent;
      } catch {
        console.warn("[MeetDataChannel] Malformed data event — ignoring");
        return;
      }

      // Resolve sender identity from LiveKit participant (server-enforced, JWT-baked)
      const senderIdentity = participant?.identity ?? "unknown";
      const senderMeta = parseMetadata(participant?.metadata);
      const senderName = participant?.name ?? otherParticipantName;
      const senderRole = senderMeta.role ?? "ENGINEER";

      // Host-governance events are only legitimate when they originate from the assigned mentor.
      // The role comes from participant.metadata, which the backend signs into each LiveKit token
      // (OrvixMeetService) and cannot be forged by a client. Without this gate any participant
      // could publish e.g. {"type":"MEETING_ENDED"} and end the meeting for everyone, or mute/
      // remove the mentor. For targeted actions we also require the event to name THIS participant.
      const HOST_ONLY_EVENTS = new Set([
        "PARTICIPANT_ADMITTED",
        "PARTICIPANT_REJECTED",
        "PARTICIPANT_MUTED",
        "PARTICIPANT_CAMERA_DISABLED",
        "PARTICIPANT_REMOVED",
        "MEETING_LOCKED",
        "MEETING_ENDED",
      ]);
      if (HOST_ONLY_EVENTS.has(event.type)) {
        if (senderRole !== "MENTOR") {
          console.warn(
            "[MeetDataChannel] Ignoring host-governance event from non-host sender:",
            event.type,
            senderIdentity
          );
          return;
        }
        const localIdentity = room.localParticipant?.identity;
        const targetId = (event as { payload?: { targetId?: string } }).payload?.targetId;
        // Targeted participant actions must be addressed to us specifically.
        const TARGETED = new Set([
          "PARTICIPANT_ADMITTED",
          "PARTICIPANT_REJECTED",
          "PARTICIPANT_MUTED",
          "PARTICIPANT_CAMERA_DISABLED",
          "PARTICIPANT_REMOVED",
        ]);
        if (TARGETED.has(event.type) && targetId && localIdentity && targetId !== localIdentity) {
          return;
        }
      }

      if (event.type === "CHAT_MESSAGE") {
        const { messageId, text, sentAt } = event.payload;
        // Duplicate guard
        if (seenMessageIds.current.has(messageId)) return;
        if (!text || typeof text !== "string") return;
        if (text.trim().length === 0 || text.length > MAX_MESSAGE_LENGTH) return;

        seenMessageIds.current.add(messageId);
        const msg: ChatMessage = {
          id: messageId,
          senderId: "REMOTE",
          senderName,
          senderRole,
          text: text.slice(0, MAX_MESSAGE_LENGTH),
          timestamp: new Date(sentAt),
        };
        setMessages((prev) =>
          [...prev, msg].sort(
            (a, b) => a.timestamp.getTime() - b.timestamp.getTime() || a.id.localeCompare(b.id)
          )
        );
        if (!showChat) {
          triggerToast(`${senderName}: ${text.substring(0, 50)}${text.length > 50 ? "…" : ""}`);
        }
      } else if (event.type === "REACTION") {
        const { emoji } = event.payload;
        if (!(ALLOWED_REACTIONS as readonly string[]).includes(emoji)) {
          console.warn("[MeetDataChannel] Rejected non-whitelisted reaction:", emoji);
          return;
        }
        spawnReaction(emoji, "REMOTE");
        triggerToast(`${senderName} reacted with ${emoji}`);
      } else if (event.type === "HAND_STATE") {
        // Reflect the other participant's raise-hand state. Not a governance event, so any
        // participant may signal it for themselves.
        setPartnerHandRaised(Boolean(event.payload?.raised));
      } else if (event.type === "PARTICIPANT_ADMITTED") {
        setWasAdmitted(true);
        triggerToast("You have been admitted to the meeting.");
      } else if (event.type === "PARTICIPANT_REJECTED") {
        setWasRejected(true);
        triggerToast("Your request to join was not accepted.");
      } else if (event.type === "PARTICIPANT_MUTED") {
        setHostMuted(true);
        triggerToast("The host muted your microphone.");
      } else if (event.type === "PARTICIPANT_CAMERA_DISABLED") {
        setHostCameraDisabled(true);
        triggerToast("The host disabled your camera.");
      } else if (event.type === "PARTICIPANT_REMOVED") {
        setWasRemoved(true);
        triggerToast("You were removed from the meeting by the host.");
      } else if (event.type === "MEETING_LOCKED") {
        setIsMeetingLocked(event.payload.locked);
        triggerToast(event.payload.locked ? "🔒 Meeting locked by host" : "🔓 Meeting unlocked by host");
      } else if (event.type === "MEETING_ENDED") {
        setIsMeetingEnded(true);
        triggerToast("Meeting ended for everyone by host.");
      } else if (event.type === "WORKSPACE_UPDATED") {
        onWorkspaceUpdatedRef.current?.();
      } else {
        console.warn("[MeetDataChannel] Unknown event type — ignoring", (event as any).type);
      }
    };

    room.on(RoomEvent.DataReceived, onDataReceived);
    return () => {
      room.off(RoomEvent.DataReceived, onDataReceived);
    };
  }, [room, otherParticipantName, showChat, spawnReaction, triggerToast]);

  // Reset partner hand on disconnect (documented decision: hand resets on reconnect)
  useEffect(() => {
    if (!room) return;
    const onParticipantLeft = () => setPartnerHandRaised(false);
    room.on(RoomEvent.ParticipantDisconnected, onParticipantLeft);
    return () => {
      room.off(RoomEvent.ParticipantDisconnected, onParticipantLeft);
    };
  }, [room]);

  const clearHostMute = useCallback(() => setHostMuted(false), []);
  const clearHostCameraDisable = useCallback(() => setHostCameraDisabled(false), []);

  return {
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
    publishHostEvent: publishEvent,
    clearHostMute,
    clearHostCameraDisable,
    onWorkspaceUpdatedRef,
  };
}
