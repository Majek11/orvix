'use client';

import React, { useEffect, useState } from 'react';
import { getGitHubStatus, getGitHubConnectUrl, disconnectGitHub } from '@/lib/api';

interface GitHubStatus {
  connected: boolean;
  githubUsername?: string;
  avatarUrl?: string;
  profileUrl?: string;
  connectedAt?: string;
}

export function GitHubConnectWidget() {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getGitHubStatus();
      setStatus(data);
    } catch (e: any) {
      setError(e.message || 'Failed to check GitHub status');
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const { authorizeUrl } = await getGitHubConnectUrl();
      window.location.href = authorizeUrl;
    } catch (e: any) {
      setError(e.message || 'Failed to initiate GitHub connect');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your GitHub account?')) return;
    setLoading(true);
    try {
      await disconnectGitHub();
      await loadStatus();
    } catch (e: any) {
      setError(e.message || 'Failed to disconnect GitHub account');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 animate-pulse flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-slate-800" />
        <div className="h-4 w-40 bg-slate-800 rounded" />
      </div>
    );
  }

  return (
    <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950/90 border border-slate-800/80 shadow-xl backdrop-blur-md">
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-950/40 border border-red-800/50 text-red-300 text-xs">
          {error}
        </div>
      )}

      {!status?.connected ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-white shadow-inner">
              <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white">Connect GitHub Account</h4>
              <p className="text-xs text-slate-400">Connect your account to link Orvix engineering assignments to real repositories.</p>
            </div>
          </div>
          <button
            onClick={handleConnect}
            disabled={connecting}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
          >
            {connecting ? (
              <span>Connecting...</span>
            ) : (
              <>
                <span>Connect GitHub</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {status.avatarUrl ? (
              <img
                src={status.avatarUrl}
                alt={status.githubUsername}
                className="w-10 h-10 rounded-full border border-indigo-500/40 shadow-md"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-indigo-900/50 border border-indigo-500/40 flex items-center justify-center text-indigo-300 font-bold text-sm">
                {status.githubUsername?.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">@{status.githubUsername}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Connected
                </span>
              </div>
              <a
                href={status.profileUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors inline-flex items-center gap-1 mt-0.5"
              >
                <span>View GitHub Profile</span>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
          </div>

          <button
            onClick={handleDisconnect}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/40 hover:border-red-800/50 text-slate-400 hover:text-red-300 text-xs font-medium border border-slate-700 transition-all"
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
