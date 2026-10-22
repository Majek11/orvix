'use client';

import { rememberGitHubOAuthState } from '@/lib/githubOAuthState';
import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { getGitHubStatus, getGitHubConnectUrl, disconnectGitHub } from '@/lib/api';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/spinner';

interface GitHubStatus {
  connected: boolean;
  githubUsername?: string;
  avatarUrl?: string;
  profileUrl?: string;
  connectedAt?: string;
}

/** GitHub's mark (brand icon; not part of the icon set). */
export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export function GitHubConnectWidget() {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);


  // Loading starts true; state is only set from the request's callbacks.
  const loadStatus = () =>
    getGitHubStatus()
      .then((data) => {
        setStatus(data);
        setError(null);
      })
      .catch((e: unknown) => setError((e instanceof Error && e.message) || 'Failed to check GitHub status'))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadStatus();
  }, []);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const { authorizeUrl, state } = await getGitHubConnectUrl();
      rememberGitHubOAuthState(state);
      window.location.href = authorizeUrl;
    } catch (e: unknown) {
      setError((e instanceof Error && e.message) || 'Failed to initiate GitHub connect');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your GitHub account?')) return;
    setLoading(true);
    try {
      await disconnectGitHub();
      await loadStatus();
    } catch (e: unknown) {
      setError((e instanceof Error && e.message) || 'Failed to disconnect GitHub account');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
        <Skeleton className="size-10 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs">
      {error && (
        <p className="type-small rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-destructive">{error}</p>
      )}

      {!status?.connected ? (
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
              <GitHubMark className="size-5" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="type-label">Connect GitHub</span>
              <span className="type-small text-muted-foreground">Link your assignments to real repositories you own.</span>
            </div>
          </div>
          <Button onClick={handleConnect} disabled={connecting} className="w-full sm:w-auto">
            {connecting && <Spinner data-icon="inline-start" />}
            {connecting ? 'Connecting' : 'Connect GitHub'}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar className="size-10">
              {status.avatarUrl && <AvatarImage src={status.avatarUrl} alt={status.githubUsername} />}
              <AvatarFallback>{status.githubUsername?.charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="type-label">@{status.githubUsername}</span>
                <Badge variant="success">Connected</Badge>
              </div>
              {status.profileUrl && (
                <a
                  href={status.profileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="type-small inline-flex items-center gap-1 text-link hover:underline"
                >
                  View profile
                  <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleDisconnect}>
            Disconnect
          </Button>
        </div>
      )}
    </div>
  );
}
