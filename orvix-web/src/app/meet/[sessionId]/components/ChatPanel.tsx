"use client";

import { useRef, useEffect } from "react";
import { ChatMessage } from "../types";

interface ChatPanelProps {
  messages: ChatMessage[];
  chatInput: string;
  setChatInput: (v: string) => void;
  sendMessage: (text: string) => void;
  rateLimitExceeded: boolean;
  onClose: () => void;
}

function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ChatPanel({
  messages,
  chatInput,
  setChatInput,
  sendMessage,
  rateLimitExceeded,
  onClose,
}: ChatPanelProps) {
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    const text = chatInput.trim();
    if (!text || rateLimitExceeded) return;
    sendMessage(text);
    setChatInput("");
    inputRef.current?.focus();
  };

  return (
    <aside className="w-80 border-l border-gray-800 bg-gray-900/95 backdrop-blur-md flex flex-col z-30">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-800 px-5 py-4 flex-shrink-0">
        <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
          💬 Chat
        </h3>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white text-xs font-mono"
          aria-label="Close chat"
        >
          ✕ CLOSE
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-12 space-y-2">
            <span className="text-3xl">💬</span>
            <p className="text-xs font-mono text-gray-500">No messages yet.</p>
            <p className="text-[10px] font-mono text-gray-600">
              Be the first to say hello!
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col space-y-1 ${
                msg.senderId === "LOCAL" ? "items-end" : "items-start"
              }`}
            >
              <div className="flex items-center space-x-1.5 text-[10px] font-mono text-gray-500">
                {msg.senderId === "REMOTE" && (
                  <span className="font-bold text-indigo-400">
                    {msg.senderName}
                  </span>
                )}
                <span>{formatTime(msg.timestamp)}</span>
                {msg.senderId === "LOCAL" && (
                  <span className="font-bold text-emerald-400">You</span>
                )}
              </div>
              <div
                className={`max-w-[90%] px-3 py-2 rounded-2xl text-xs font-sans leading-relaxed break-words ${
                  msg.senderId === "LOCAL"
                    ? "bg-indigo-600 text-white rounded-br-sm"
                    : "bg-gray-800 text-gray-100 rounded-bl-sm border border-gray-700"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-800 p-3 flex-shrink-0">
        {rateLimitExceeded && (
          <p className="text-[10px] font-mono text-red-400 mb-1.5 px-1">
            ⚠ Sending too fast — please wait.
          </p>
        )}
        <div className="flex items-end space-x-2">
          <textarea
            ref={inputRef}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Type a message… (Enter to send)"
            rows={2}
            maxLength={1000}
            disabled={rateLimitExceeded}
            aria-label="Chat message input"
            className="flex-1 bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 font-sans resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={!chatInput.trim() || rateLimitExceeded}
            aria-label="Send message"
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors flex-shrink-0"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          </button>
        </div>
        <p className="text-[10px] font-mono text-gray-600 mt-1 px-1">
          Shift+Enter for new line · {chatInput.length}/1000
        </p>
      </div>
    </aside>
  );
}
