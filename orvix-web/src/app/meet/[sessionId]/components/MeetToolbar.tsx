"use client";

import { useState } from "react";
import { ALLOWED_REACTIONS } from "../hooks/useMeetDataChannel";
import { LayoutMode } from "../types";

interface MeetToolbarProps {
  isMicMuted: boolean;
  isCameraOff: boolean;
  isScreenSharing: boolean;
  /** The host has turned off this participant's mic / camera; the server refuses to publish it. */
  micLocked?: boolean;
  cameraLocked?: boolean;
  showChat: boolean;
  showPeoplePanel: boolean;
  showEngineeringPanel: boolean;
  showWorkspacePanel: boolean;
  showReactionBar: boolean;
  handRaised: boolean;
  isFullscreen: boolean;
  layoutMode: LayoutMode;
  unreadCount: number;
  participantCount: number;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onToggleScreenShare: () => void;
  onToggleChat: () => void;
  onTogglePeople: () => void;
  onToggleEngineering: () => void;
  onToggleWorkspace: () => void;
  onToggleReactionBar: () => void;
  onSendReaction: (emoji: string) => void;
  onToggleHand: () => void;
  onToggleFullscreen: () => void;
  onToggleLayout: () => void;
  onOpenSettings: () => void;
  onLeave: () => void;
}

export default function MeetToolbar({
  isMicMuted,
  isCameraOff,
  isScreenSharing,
  micLocked = false,
  cameraLocked = false,
  showChat,
  showPeoplePanel,
  showEngineeringPanel,
  showWorkspacePanel,
  showReactionBar,
  handRaised,
  isFullscreen,
  layoutMode,
  unreadCount,
  participantCount,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
  onToggleChat,
  onTogglePeople,
  onToggleEngineering,
  onToggleWorkspace,
  onToggleReactionBar,
  onSendReaction,
  onToggleHand,
  onToggleFullscreen,
  onToggleLayout,
  onOpenSettings,
  onLeave,
}: MeetToolbarProps) {
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  return (
    <footer className="h-20 border-t border-gray-800 bg-gray-900/90 backdrop-blur-md flex items-center justify-center px-4 gap-2 z-20 flex-wrap">
      {/* Mic */}
      <button
        onClick={onToggleMic}
        disabled={micLocked}
        title={micLocked ? "The host turned off your microphone" : undefined}
        aria-label={micLocked ? "Microphone turned off by the host" : isMicMuted ? "Unmute microphone" : "Mute microphone"}
        className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          isMicMuted
            ? "bg-red-500/20 border-red-500/40 text-red-400 hover:bg-red-500/30"
            : "bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
        }`}
      >
        <span>{isMicMuted ? "🎤" : "🎙️"}</span>
        <span className="hidden sm:inline">{micLocked ? "Muted by host" : isMicMuted ? "Unmute" : "Mic On"}</span>
      </button>

      {/* Camera */}
      <button
        onClick={onToggleCamera}
        disabled={cameraLocked}
        title={cameraLocked ? "The host turned off your camera" : undefined}
        aria-label={cameraLocked ? "Camera turned off by the host" : isCameraOff ? "Start camera" : "Stop camera"}
        className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${
          isCameraOff
            ? "bg-red-500/20 border-red-500/40 text-red-400 hover:bg-red-500/30"
            : "bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
        }`}
      >
        <span>{isCameraOff ? "📷" : "📹"}</span>
        <span className="hidden sm:inline">{cameraLocked ? "Off by host" : isCameraOff ? "Start Video" : "Cam On"}</span>
      </button>

      {/* Screen Share */}
      <button
        onClick={onToggleScreenShare}
        aria-label={isScreenSharing ? "Stop screen share" : "Share screen"}
        className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
          isScreenSharing
            ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/30"
            : "bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
        }`}
      >
        <span>🖥️</span>
        <span className="hidden sm:inline">{isScreenSharing ? "Sharing" : "Share"}</span>
      </button>

      {/* Engineering Context Panel Toggle */}
      <button
        onClick={onToggleEngineering}
        aria-label="Toggle engineering context"
        className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
          showEngineeringPanel
            ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/30"
            : "bg-gray-800 border-gray-700 text-indigo-300 hover:bg-gray-700"
        }`}
      >
        <span>⚡</span>
        <span className="hidden sm:inline">Engineering</span>
      </button>

      {/* Collaborative Workspace */}
      <button
        onClick={onToggleWorkspace}
        aria-label="Toggle collaborative workspace"
        className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
          showWorkspacePanel
            ? "bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-600/30"
            : "bg-gray-800 border-gray-700 text-emerald-300 hover:bg-gray-700"
        }`}
      >
        <span>📝</span>
        <span className="hidden sm:inline">Workspace</span>
      </button>

      {/* Chat with unread badge */}
      <div className="relative">
        <button
          onClick={onToggleChat}
          aria-label="Toggle chat panel"
          className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
            showChat
              ? "bg-indigo-600 border-indigo-500 text-white"
              : "bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
          }`}
        >
          <span>💬</span>
          <span className="hidden sm:inline">Chat</span>
        </button>
        {unreadCount > 0 && !showChat && (
          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold font-mono flex items-center justify-center shadow-lg">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </div>

      {/* Reactions */}
      <div className="relative">
        <button
          onClick={onToggleReactionBar}
          aria-label="Send reaction"
          className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
            showReactionBar
              ? "bg-amber-600 border-amber-500 text-white"
              : "bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
          }`}
        >
          <span>😊</span>
          <span className="hidden lg:inline">React</span>
        </button>
        {showReactionBar && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-gray-900 border border-gray-700 rounded-2xl px-3 py-2.5 flex items-center gap-1.5 shadow-2xl z-50">
            {ALLOWED_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => onSendReaction(emoji)}
                aria-label={`React with ${emoji}`}
                className="text-2xl hover:scale-125 transition-transform duration-150 rounded-xl p-1 hover:bg-gray-800"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Raise Hand */}
      <button
        onClick={onToggleHand}
        aria-label={handRaised ? "Lower hand" : "Raise hand"}
        className={`p-3.5 rounded-2xl border text-xs font-bold font-mono transition-all flex items-center gap-2 ${
          handRaised
            ? "bg-amber-500 border-amber-400 text-gray-950 shadow-lg shadow-amber-500/30"
            : "bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
        }`}
      >
        <span>✋</span>
        <span className="hidden lg:inline">{handRaised ? "Lower" : "Hand"}</span>
      </button>

      {/* People */}
      <button
        onClick={onTogglePeople}
        aria-label="Toggle people panel"
        className={`px-3 py-3.5 rounded-2xl border text-xs font-mono font-bold transition-colors flex items-center gap-1.5 ${
          showPeoplePanel
            ? "bg-indigo-600 border-indigo-500 text-white"
            : "bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700"
        }`}
      >
        <span>👥</span>
        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
          {participantCount}
        </span>
      </button>

      {/* More menu */}
      <div className="relative">
        <button
          onClick={() => setShowMoreMenu((v) => !v)}
          aria-label="More options"
          className="p-3.5 rounded-2xl bg-gray-800 border border-gray-700 hover:bg-gray-700 text-white text-xs font-mono font-bold flex items-center gap-1 transition-all"
        >
          <span>⋯</span>
          <span className="hidden sm:inline">More</span>
        </button>
        {showMoreMenu && (
          <div className="absolute bottom-16 left-0 bg-gray-900 border border-gray-800 rounded-2xl p-2 w-52 shadow-2xl space-y-1 font-mono text-xs z-50">
            <button
              onClick={() => { onToggleLayout(); setShowMoreMenu(false); }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-gray-800 text-gray-200"
            >
              📐 Layout: {layoutMode}
            </button>
            <button
              onClick={() => { onToggleFullscreen(); setShowMoreMenu(false); }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-gray-800 text-gray-200"
            >
              ⛶ {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            </button>
            <button
              onClick={() => { onOpenSettings(); setShowMoreMenu(false); }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-gray-800 text-gray-200"
            >
              ⚙️ Device Settings
            </button>
          </div>
        )}
      </div>

      {/* Leave */}
      <button
        onClick={onLeave}
        aria-label="Leave meeting"
        className="px-5 py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs tracking-wider uppercase font-mono shadow-lg shadow-red-600/30 transition-all ml-1 flex items-center gap-1.5"
      >
        <span>🔴</span>
        <span>LEAVE</span>
      </button>
    </footer>
  );
}
