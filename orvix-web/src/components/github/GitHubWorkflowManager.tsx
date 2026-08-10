'use client';

import React, { useEffect, useState } from 'react';
import {
  getGitHubStatus,
  getGitHubRepositories,
  connectGitHubRepository,
  submitGitHubPullRequest,
  getWorkState
} from '@/lib/api';
import { GitHubConnectWidget } from './GitHubConnectWidget';

interface Repository {
  id: string;
  githubRepoId: number;
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  isPrivate: boolean;
  htmlUrl: string;
}

interface PullRequest {
  githubPrId: number;
  prNumber: number;
  title: string;
  description: string;
  htmlUrl: string;
  sourceBranch: string;
  targetBranch: string;
  authorUsername: string;
  status: string;
}

interface WorkStateData {
  assignmentId: string;
  workState: string;
  connectedRepo?: Repository;
  recommendedBranch?: string;
  gitCheckoutCommand?: string;
  pullRequest?: PullRequest;
}

interface Props {
  assignmentId: string;
}

const WORK_STATE_STEPS = [
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'REPOSITORY_CONNECTED', label: 'Repo Linked' },
  { key: 'PR_SUBMITTED', label: 'PR Submitted' },
  { key: 'UNDER_REVIEW', label: 'Under Review' },
  { key: 'UPDATED', label: 'Updated' },
  { key: 'COMPLETED', label: 'Completed' }
];

export function GitHubWorkflowManager({ assignmentId }: Props) {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [workStateData, setWorkStateData] = useState<WorkStateData | null>(null);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRepoFullName, setSelectedRepoFullName] = useState('');
  const [prUrl, setPrUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingRepo, setSubmittingRepo] = useState(false);
  const [submittingPr, setSubmittingPr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    loadWorkflow();
  }, [assignmentId]);

  const loadWorkflow = async () => {
    setLoading(true);
    setError(null);
    try {
      const statusData = await getGitHubStatus();
      setIsConnected(statusData.connected);

      if (statusData.connected) {
        const [stateRes, reposRes] = await Promise.all([
          getWorkState(assignmentId).catch(() => null),
          getGitHubRepositories().catch(() => [])
        ]);

        if (stateRes) setWorkStateData(stateRes);
        if (reposRes) setRepos(reposRes);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load GitHub workflow');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectRepo = async () => {
    if (!selectedRepoFullName) return;
    setSubmittingRepo(true);
    setError(null);
    try {
      const res = await connectGitHubRepository(assignmentId, selectedRepoFullName);
      setWorkStateData(res);
      setSuccessMessage(`Connected repository ${selectedRepoFullName}`);
    } catch (e: any) {
      setError(e.message || 'Failed to connect repository');
    } finally {
      setSubmittingRepo(false);
    }
  };

  const handleSubmitPR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prUrl.trim()) return;
    setSubmittingPr(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await submitGitHubPullRequest(assignmentId, prUrl.trim());
      setWorkStateData(res);
      setSuccessMessage('Pull Request submitted successfully and sent for review!');
      setPrUrl('');
    } catch (e: any) {
      setError(e.message || 'Failed to submit Pull Request');
    } finally {
      setSubmittingPr(false);
    }
  };

  const handleCopyCommand = () => {
    if (workStateData?.gitCheckoutCommand) {
      navigator.clipboard.writeText(workStateData.gitCheckoutCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const filteredRepos = repos.filter(r =>
    r.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse space-y-4">
        <div className="h-6 w-1/3 bg-slate-800 rounded" />
        <div className="h-20 bg-slate-800 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* GitHub Account Banner */}
      <GitHubConnectWidget />

      {error && (
        <div className="p-4 rounded-xl bg-red-950/50 border border-red-800/60 text-red-300 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-white">&times;</button>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 text-sm flex items-center justify-between">
          <span>{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-white">&times;</button>
        </div>
      )}

      {isConnected && (
        <div className="p-6 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950/90 border border-slate-800 shadow-2xl backdrop-blur-md space-y-6">
          {/* Header & Work State Tracker */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>GitHub Engineering Workflow</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-semibold">
                    {workStateData?.workState || 'ASSIGNED'}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Connect your real code repository, checkout your feature branch, and submit a Pull Request.
                </p>
              </div>
            </div>

            {/* Step Progress Tracker */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
              {WORK_STATE_STEPS.map((step, idx) => {
                const currentState = workStateData?.workState || 'ASSIGNED';
                const stateOrder = ['ASSIGNED', 'REPOSITORY_CONNECTED', 'PR_SUBMITTED', 'UNDER_REVIEW', 'UPDATED', 'COMPLETED'];
                const currentIdx = stateOrder.indexOf(currentState);
                const isPassed = currentIdx >= idx;
                const isCurrent = currentState === step.key;

                return (
                  <div
                    key={step.key}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      isCurrent
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 ring-2 ring-indigo-500/30 font-semibold'
                        : isPassed
                        ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-400'
                        : 'bg-slate-900/40 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider font-bold mb-1 opacity-75">
                      Step {idx + 1}
                    </div>
                    <div className="text-xs truncate">{step.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-800" />

          {/* Section 1: Repository Selection */}
          {!workStateData?.connectedRepo ? (
            <div className="space-y-4">
              <h4 className="text-sm font-semibold text-slate-200">1. Select Repository</h4>
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Search your GitHub repositories..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-indigo-500"
                />

                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {filteredRepos.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">No repositories found</div>
                  ) : (
                    filteredRepos.map((repo) => (
                      <div
                        key={repo.id || repo.fullName}
                        onClick={() => setSelectedRepoFullName(repo.fullName)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                          selectedRepoFullName === repo.fullName
                            ? 'bg-indigo-950/40 border-indigo-500/80 text-white'
                            : 'bg-slate-900/50 border-slate-800 hover:border-slate-700 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs text-indigo-400">{repo.fullName}</span>
                          {repo.isPrivate && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400 font-mono">Private</span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500">Branch: {repo.defaultBranch}</span>
                      </div>
                    ))
                  )}
                </div>

                <button
                  onClick={handleConnectRepo}
                  disabled={!selectedRepoFullName || submittingRepo}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold transition-all shadow-lg shadow-indigo-600/20"
                >
                  {submittingRepo ? 'Connecting...' : `Connect Repository (${selectedRepoFullName || 'Select one'})`}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-200">1. Connected Repository</h4>
                <span className="text-xs text-emerald-400 font-mono flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Linked
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <a
                    href={workStateData.connectedRepo.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-bold text-indigo-400 hover:underline flex items-center gap-1.5"
                  >
                    <span>{workStateData.connectedRepo.fullName}</span>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Default Branch: <span className="font-mono text-slate-300">{workStateData.connectedRepo.defaultBranch}</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Section 2: Recommended Branch */}
          {workStateData?.gitCheckoutCommand && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-slate-200">2. Recommended Work Branch</h4>
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4 font-mono text-xs">
                <span className="text-indigo-300 truncate">{workStateData.gitCheckoutCommand}</span>
                <button
                  onClick={handleCopyCommand}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-sans text-xs transition-colors shrink-0 flex items-center gap-1.5"
                >
                  {copied ? (
                    <span className="text-emerald-400 font-semibold">Copied!</span>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Section 3: Submit Pull Request */}
          {workStateData?.connectedRepo && (
            <div className="space-y-4">
              <h4 className="text-sm font-semibold text-slate-200">3. Submit Engineering Work</h4>
              <form onSubmit={handleSubmitPR} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    GitHub Pull Request URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://github.com/your-username/your-repo/pull/42"
                    value={prUrl}
                    onChange={(e) => setPrUrl(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingPr || !prUrl.trim()}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold transition-all shadow-lg shadow-emerald-600/20"
                >
                  {submittingPr ? 'Validating & Submitting...' : 'Submit for Code Review'}
                </button>
              </form>
            </div>
          )}

          {/* Active Pull Request Card */}
          {workStateData?.pullRequest && (
            <div className="p-4 rounded-xl bg-indigo-950/30 border border-indigo-800/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300">Active Pull Request</span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-mono uppercase">
                  {workStateData.pullRequest.status}
                </span>
              </div>
              <div>
                <a
                  href={workStateData.pullRequest.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-bold text-white hover:text-indigo-400 transition-colors flex items-center gap-1.5"
                >
                  <span>#{workStateData.pullRequest.prNumber}: {workStateData.pullRequest.title}</span>
                  <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
                <p className="text-xs text-slate-400 mt-1 font-mono">
                  {workStateData.pullRequest.sourceBranch} &rarr; {workStateData.pullRequest.targetBranch}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
