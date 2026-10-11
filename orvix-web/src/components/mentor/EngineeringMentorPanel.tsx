'use client';

import React, { useState, useEffect, useRef } from 'react';
import { fetchWithAuth } from '@/lib/api';

export type MentorMode = 'BEFORE_WORK' | 'DURING_WORK' | 'AFTER_SUBMISSION' | 'REVIEW_RESPONSE';
export type MentorResponseType = 'QUESTION' | 'HINT' | 'EXPLANATION' | 'CHALLENGE' | 'CLARIFICATION' | 'SUMMARY';

export interface MentorMessage {
  id: string;
  sender: 'ENGINEER' | 'MENTOR';
  responseType?: MentorResponseType;
  content: string;
  hintLevel?: number;
  createdAt: string;
}

export interface MentorSession {
  id: string;
  assignmentId: string;
  companyId: string;
  productId?: string;
  mode: MentorMode;
  currentHintLevel: number;
  messages: MentorMessage[];
}

interface EngineeringMentorPanelProps {
  assignmentId: string;
  companyName?: string;
  productName?: string;
}

export default function EngineeringMentorPanel({
  assignmentId,
  companyName = 'Company Architecture',
  productName = 'Product Constraints'
}: EngineeringMentorPanelProps) {
  const [activeMode, setActiveMode] = useState<MentorMode>('BEFORE_WORK');
  const [session, setSession] = useState<MentorSession | null>(null);
  const [messages, setMessages] = useState<MentorMessage[]>([]);
  const [inputContent, setInputContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Load or create session whenever mode or assignmentId changes
  useEffect(() => {
    if (!assignmentId) return;

    let isMounted = true;
    setLoading(true);
    setError(null);

    fetchWithAuth('/mentor/sessions', {
      method: 'POST',
      body: JSON.stringify({
        assignmentId,
        mode: activeMode
      })
    })
      .then((res) => {
        if (isMounted) {
          setSession(res);
          setMessages(res.messages || []);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to initialize engineering mentor session');
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [assignmentId, activeMode]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputContent.trim() || !session || loading) return;

    const userText = inputContent.trim();
    setInputContent('');
    setLoading(true);
    setError(null);

    // Optimistic UI insert for Engineer message
    const tempUserMsg: MentorMessage = {
      id: `temp-${Date.now()}`,
      sender: 'ENGINEER',
      content: userText,
      createdAt: new Date().toISOString()
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const updatedSession: MentorSession = await fetchWithAuth(`/mentor/sessions/${session.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: userText })
      });
      setSession(updatedSession);
      setMessages(updatedSession.messages || []);
    } catch (err: any) {
      setError(err.message || 'Failed to send message to mentor');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestHint = async () => {
    if (!session || hintLoading) return;

    setHintLoading(true);
    setError(null);

    try {
      const hintRes = await fetchWithAuth(`/mentor/sessions/${session.id}/hints`, {
        method: 'POST'
      });
      setSession((prev) => (prev ? { ...prev, currentHintLevel: hintRes.hintLevel } : null));
      setMessages((prev) => [...prev, hintRes.hintMessage]);
    } catch (err: any) {
      setError(err.message || 'Failed to request hint');
    } finally {
      setHintLoading(false);
    }
  };

  const getResponseTypeBadge = (type?: MentorResponseType) => {
    switch (type) {
      case 'QUESTION':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">SOCRATIC QUESTION</span>;
      case 'CHALLENGE':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-purple-500/20 text-purple-400 border border-purple-500/30">DESIGN CHALLENGE</span>;
      case 'HINT':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">SOCRATIC HINT</span>;
      case 'EXPLANATION':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">CONCEPT EXPLANATION</span>;
      case 'CLARIFICATION':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">REQUIREMENT CLARIFICATION</span>;
      case 'SUMMARY':
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">REFLECTION SUMMARY</span>;
      default:
        return <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-500/20 text-slate-400 border border-slate-500/30">MENTOR GUIDANCE</span>;
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col h-[650px] backdrop-blur-md">
      {/* Header */}
      <div className="px-5 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20">
            M
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              Orvix Engineering Mentor
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            </h3>
            <p className="text-xs text-slate-400">
              {companyName} • {productName} Context Active
            </p>
          </div>
        </div>

        {/* Progressive Hint Button */}
        {session && (
          <button
            onClick={handleRequestHint}
            disabled={hintLoading || session.currentHintLevel >= 3}
            className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg transition flex items-center gap-1.5 border ${
              session.currentHintLevel >= 3
                ? 'bg-slate-800/50 text-slate-500 border-slate-700/40 cursor-not-allowed'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20 shadow-sm'
            }`}
          >
            {hintLoading ? 'Generating Hint...' : `Request Hint (${session.currentHintLevel}/3)`}
          </button>
        )}
      </div>

      {/* Mode Selector */}
      <div className="px-5 py-2.5 bg-slate-900/60 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none font-mono">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mr-1">Mode:</span>
        {(
          [
            { id: 'BEFORE_WORK', label: '1. Before Starting' },
            { id: 'DURING_WORK', label: '2. Architecture & Design' },
            { id: 'AFTER_SUBMISSION', label: '3. Post-PR Reflection' },
            { id: 'REVIEW_RESPONSE', label: '4. Review Feedback' }
          ] as { id: MentorMode; label: string }[]
        ).map((m) => (
          <button
            key={m.id}
            onClick={() => setActiveMode(m.id)}
            className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap transition uppercase tracking-wider ${
              activeMode === m.id
                ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800 font-semibold'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Message Thread */}
      <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-gradient-to-b from-slate-950/40 to-slate-900/40">
        {messages.length === 0 && !loading && (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <p className="text-sm font-medium text-slate-400">Ask the Senior Mentor about architectural tradeoffs or requirements.</p>
            <p className="text-xs text-slate-500 max-w-md mt-1">
              The mentor guides with Socratic questions and challenges, avoiding raw solution code.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === 'ENGINEER' ? 'items-end' : 'items-start'}`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                {msg.sender === 'ENGINEER' ? 'You (Engineer)' : 'Senior Principal Mentor'}
              </span>
              {msg.sender === 'MENTOR' && getResponseTypeBadge(msg.responseType)}
              {msg.hintLevel && (
                <span className="text-[10px] font-medium px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded">
                  Level {msg.hintLevel}
                </span>
              )}
            </div>

            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                msg.sender === 'ENGINEER'
                  ? 'bg-indigo-600 text-white rounded-br-none shadow-md'
                  : 'bg-slate-800/90 text-slate-200 border border-slate-700/60 rounded-bl-none shadow-md'
              }`}
            >
              <div className="whitespace-pre-wrap">{msg.content}</div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-3 text-slate-400 text-xs py-2">
            <div className="flex space-x-1">
              <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
            <span>Mentor evaluating architecture & context...</span>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300 ml-2">
              ✕
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-4 py-2 bg-slate-950/70 border-t border-slate-800/60 flex items-center gap-2 overflow-x-auto">
        <span className="text-[10px] font-bold uppercase text-slate-500 shrink-0">Quick Prompts:</span>
        {[
          "How do I handle external service timeouts?",
          "What trade-offs exist for sync vs async processing?",
          "How should I structure unit tests for this?",
          "What logs confirm connection pool starvation?"
        ].map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setInputContent(chip)}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium rounded-full border border-slate-700 whitespace-nowrap transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Area */}
      <form onSubmit={handleSendMessage} className="p-4 bg-slate-950/90 border-t border-slate-800">
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputContent}
            onChange={(e) => setInputContent(e.target.value)}
            placeholder="Ask mentor a Socratic question or propose a design tradeoff..."
            disabled={loading}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-3 pr-24 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />
          <button
            type="submit"
            disabled={loading || !inputContent.trim()}
            className="absolute right-2 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition shadow-sm"
          >
            {loading ? 'Sending...' : 'Ask Mentor'}
          </button>
        </div>
        <div className="flex justify-between items-center mt-2 px-1 text-[11px] text-slate-500">
          <span>🔒 Secrets & credentials automatically sanitized</span>
          <span>Max 50 messages / session</span>
        </div>
      </form>
    </div>
  );
}
