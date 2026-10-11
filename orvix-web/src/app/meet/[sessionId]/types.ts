// Shared types for the Orvix Meet meeting room

export type MeetingStep = "LOBBY" | "ACTIVE" | "ENDED";
export type LayoutMode = "GRID" | "SPEAKER" | "SCREEN_SHARE";
export type ConnectionQuality = "EXCELLENT" | "GOOD" | "POOR" | "RECONNECTING";

export interface ChatMessage {
  id: string;
  senderId: "LOCAL" | "REMOTE";
  senderName: string;
  senderRole: string;
  text: string;
  timestamp: Date;
}

export interface FloatingReaction {
  id: string;
  emoji: string;
  senderId: "LOCAL" | "REMOTE";
  tileX: number; // % left offset within the tile
}
