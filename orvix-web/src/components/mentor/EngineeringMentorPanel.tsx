'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Lightbulb, Lock, Send, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { fetchWithAuth } from '@/lib/api';
import { cn } from '@/lib/utils';

const RESPONSE_TYPE_LABEL: Record<MentorResponseType, string> = {
  QUESTION: 'Question',
  CHALLENGE: 'Challenge',
  HINT: 'Hint',
  EXPLANATION: 'Explanation',
  CLARIFICATION: 'Clarification',
  SUMMARY: 'Summary',
};

const MODES: { id: MentorMode; label: string }[] = [
  { id: 'BEFORE_WORK', label: 'Before starting' },
  { id: 'DURING_WORK', label: 'Design' },
  { id: 'AFTER_SUBMISSION', label: 'After the PR' },
  { id: 'REVIEW_RESPONSE', label: 'Review feedback' },
];

const QUICK_PROMPTS = [
  'How do I handle external service timeouts?',
  'What are the trade-offs of sync vs async processing?',
  'How should I structure the tests for this?',
  'Which logs would confirm connection pool starvation?',
];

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
  // Which assignment/mode the loaded session belongs to; while it differs, the panel is loading.
  const sessionKey = `${assignmentId}:${activeMode}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const busy = loading || (Boolean(assignmentId) && loadedKey !== sessionKey);
  const [hintLoading, setHintLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, busy]);

  // Load or create session whenever mode or assignmentId changes
  useEffect(() => {
    if (!assignmentId) return;

    let isMounted = true;

    fetchWithAuth('/mentor/sessions', {
      method: 'POST',
      body: JSON.stringify({
        assignmentId,
        mode: activeMode
      })
    })
      .then((res) => {
        if (isMounted) {
          setError(null);
          setSession(res);
          setMessages(res.messages || []);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError((err instanceof Error && err.message) || 'Failed to load guided hints');
        }
      })
      .finally(() => {
        if (isMounted) setLoadedKey(`${assignmentId}:${activeMode}`);
      });

    return () => {
      isMounted = false;
    };
  }, [assignmentId, activeMode]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputContent.trim() || !session || busy) return;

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
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || 'Failed to get a hint');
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
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || 'Failed to request hint');
    } finally {
      setHintLoading(false);
    }
  };

  return (
    <div className="flex h-[650px] flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <span className="type-label">Guided hints</span>
          <span className="type-small truncate text-muted-foreground">
            Context: {companyName}, {productName}
          </span>
        </div>
        {session && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleRequestHint}
            disabled={hintLoading || session.currentHintLevel >= 3}
          >
            {hintLoading ? <Spinner data-icon="inline-start" /> : <Lightbulb data-icon="inline-start" />}
            {hintLoading ? 'Getting a hint' : `Hint ${session.currentHintLevel} of 3`}
          </Button>
        )}
      </div>

      {/* Mode */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b px-4 py-2" role="group" aria-label="Hint type">
        {MODES.map((m) => (
          <Button
            key={m.id}
            size="xs"
            variant={activeMode === m.id ? 'secondary' : 'ghost'}
            aria-pressed={activeMode === m.id}
            onClick={() => setActiveMode(m.id)}
            className="shrink-0"
          >
            {m.label}
          </Button>
        ))}
      </div>

      {/* Thread */}
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        {messages.length === 0 && !busy && (
          <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
            <p className="type-body font-medium">Describe what you&apos;re stuck on</p>
            <p className="type-small max-w-md text-muted-foreground">
              You&apos;ll get prepared questions and prompts that match the topic you mention. They aren&apos;t AI and don&apos;t
              read your code; they&apos;re here to point your thinking in a useful direction.
            </p>
          </div>
        )}

        {messages.map((msg) => {
          const mine = msg.sender === 'ENGINEER';
          return (
            <div key={msg.id} className={cn('flex flex-col gap-1', mine ? 'items-end' : 'items-start')}>
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-muted-foreground">{mine ? 'You' : 'Hint'}</span>
                {!mine && msg.responseType && <Badge variant="secondary">{RESPONSE_TYPE_LABEL[msg.responseType]}</Badge>}
                {msg.hintLevel && <Badge variant="alert">Hint {msg.hintLevel}</Badge>}
              </div>
              <div
                className={cn(
                  'type-small max-w-[85%] whitespace-pre-wrap rounded-xl px-4 py-3',
                  mine ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border bg-surface text-foreground'
                )}
              >
                {msg.content}
              </div>
            </div>
          );
        })}

        {busy && (
          <span className="type-small flex items-center gap-2 text-muted-foreground">
            <Spinner /> Finding a prompt
          </span>
        )}

        {error && (
          <div className="type-small flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-destructive">
            <span>{error}</span>
            <Button variant="ghost" size="icon-xs" onClick={() => setError(null)} aria-label="Dismiss error">
              <X />
            </Button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick prompts */}
      <div className="flex items-center gap-2 overflow-x-auto border-t px-4 py-2">
        <span className="type-small shrink-0 text-muted-foreground">Try:</span>
        {QUICK_PROMPTS.map((chip) => (
          <Button key={chip} type="button" size="xs" variant="outline" className="shrink-0 rounded-full" onClick={() => setInputContent(chip)}>
            {chip}
          </Button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSendMessage} className="flex flex-col gap-2 border-t p-3">
        <div className="flex gap-2">
          <Input
            value={inputContent}
            onChange={(e) => setInputContent(e.target.value)}
            placeholder="What are you working on? e.g. retries, caching, idempotency"
            aria-label="Describe what you are working on"
            disabled={busy}
            className="flex-1"
          />
          <Button type="submit" disabled={busy || !inputContent.trim()}>
            <Send data-icon="inline-start" />
            Send
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Lock className="size-3" />
            Secrets and credentials are removed before sending
          </span>
          <span>Up to 50 messages per session</span>
        </div>
      </form>
    </div>
  );
}
