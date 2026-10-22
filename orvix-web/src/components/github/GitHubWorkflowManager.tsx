'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  getGitHubStatus,
  getGitHubRepositories,
  connectGitHubRepository,
  submitGitHubPullRequest,
  getWorkState
} from '@/lib/api';
import { Check, Copy, ExternalLink, GitBranch, X } from 'lucide-react';
import { GitHubConnectWidget } from './GitHubConnectWidget';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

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
  { key: 'REPOSITORY_CONNECTED', label: 'Repository linked' },
  { key: 'PR_SUBMITTED', label: 'PR submitted' },
  { key: 'UNDER_REVIEW', label: 'In review' },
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


  // State changes happen in the request callbacks, so a reload does not cascade renders.
  const loadWorkflow = useCallback(
    () =>
      getGitHubStatus()
        .then(async (statusData) => {
          setError(null);
          setIsConnected(statusData.connected);
          if (statusData.connected) {
            const [stateRes, reposRes] = await Promise.all([
              getWorkState(assignmentId).catch(() => null),
              getGitHubRepositories().catch(() => []),
            ]);
            if (stateRes) setWorkStateData(stateRes);
            if (reposRes) setRepos(reposRes);
          }
        })
        .catch((e: unknown) => setError((e instanceof Error && e.message) || 'Failed to load GitHub workflow'))
        .finally(() => setLoading(false)),
    [assignmentId]
  );

  useEffect(() => {
    loadWorkflow();
  }, [loadWorkflow]);

  const handleConnectRepo = async () => {
    if (!selectedRepoFullName) return;
    setSubmittingRepo(true);
    setError(null);
    try {
      const res = await connectGitHubRepository(assignmentId, selectedRepoFullName);
      setWorkStateData(res);
      setSuccessMessage(`Connected repository ${selectedRepoFullName}`);
    } catch (e: unknown) {
      setError((e instanceof Error && e.message) || 'Failed to connect repository');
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
      setSuccessMessage('Pull request submitted and sent for review.');
      setPrUrl('');
    } catch (e: unknown) {
      setError((e instanceof Error && e.message) || 'Failed to submit Pull Request');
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
      <div className="flex flex-col gap-3">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  const currentState = workStateData?.workState || 'ASSIGNED';
  const stateOrder = WORK_STATE_STEPS.map((step) => step.key);
  const currentIdx = stateOrder.indexOf(currentState);
  const currentLabel = WORK_STATE_STEPS.find((step) => step.key === currentState)?.label ?? currentState;

  return (
    <div className="flex flex-col gap-6">
      <GitHubConnectWidget />

      {error && (
        <div className="type-small flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-destructive">
          <span>{error}</span>
          <Button variant="ghost" size="icon-xs" onClick={() => setError(null)} aria-label="Dismiss error">
            <X />
          </Button>
        </div>
      )}

      {successMessage && (
        <div className="type-small flex items-center justify-between gap-2 rounded-lg border border-success/30 bg-success-soft p-3 text-success-foreground">
          <span>{successMessage}</span>
          <Button variant="ghost" size="icon-xs" onClick={() => setSuccessMessage(null)} aria-label="Dismiss message">
            <X />
          </Button>
        </div>
      )}

      {isConnected && (
        <div className="flex flex-col gap-6 rounded-xl border bg-card p-5 shadow-xs">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h3 className="type-h3 flex flex-wrap items-center gap-2">
                GitHub workflow
                <Badge variant="secondary">{currentLabel}</Badge>
              </h3>
              <p className="type-small text-muted-foreground">
                Link a repository, work on the suggested branch and submit your pull request for review.
              </p>
            </div>

            {/* Progress: a real sequence */}
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {WORK_STATE_STEPS.map((step, idx) => {
                const isCurrent = currentState === step.key;
                const isPassed = currentIdx > idx;
                return (
                  <li
                    key={step.key}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={cn(
                      'flex flex-col gap-0.5 rounded-lg border p-2.5',
                      isCurrent && 'border-primary bg-accent text-accent-foreground',
                      isPassed && 'border-success/30 bg-success-soft text-success-foreground',
                      !isCurrent && !isPassed && 'text-muted-foreground'
                    )}
                  >
                    <span className="flex items-center gap-1 text-[11px]">
                      {isPassed && <Check className="size-3" />}
                      Step {idx + 1}
                    </span>
                    <span className="type-small truncate font-medium">{step.label}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <Separator />

          {/* 1. Repository */}
          {!workStateData?.connectedRepo ? (
            <section className="flex flex-col gap-3">
              <h4 className="type-label">1. Choose a repository</h4>
              <Input
                placeholder="Search your repositories"
                aria-label="Search your repositories"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <ul className="flex max-h-48 flex-col gap-1.5 overflow-y-auto" role="listbox" aria-label="Repositories">
                {filteredRepos.length === 0 ? (
                  <li className="type-small p-4 text-center text-muted-foreground">No repositories found</li>
                ) : (
                  filteredRepos.map((repo) => {
                    const selected = selectedRepoFullName === repo.fullName;
                    return (
                      <li key={repo.id || repo.fullName} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          onClick={() => setSelectedRepoFullName(repo.fullName)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors',
                            selected ? 'border-primary bg-accent' : 'bg-surface hover:border-foreground/20'
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="type-code truncate">{repo.fullName}</span>
                            {repo.isPrivate && <Badge variant="outline">Private</Badge>}
                          </span>
                          <span className="type-small shrink-0 text-muted-foreground">{repo.defaultBranch}</span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
              <Button onClick={handleConnectRepo} disabled={!selectedRepoFullName || submittingRepo}>
                {submittingRepo && <Spinner data-icon="inline-start" />}
                {submittingRepo ? 'Linking' : selectedRepoFullName ? `Link ${selectedRepoFullName}` : 'Select a repository'}
              </Button>
            </section>
          ) : (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="type-label">1. Repository</h4>
                <Badge variant="success">Linked</Badge>
              </div>
              <div className="flex flex-col gap-1 rounded-lg border bg-surface p-4">
                <a
                  href={workStateData.connectedRepo.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="type-small flex items-center gap-1.5 font-medium text-link hover:underline"
                >
                  {workStateData.connectedRepo.fullName}
                  <ExternalLink className="size-3.5" />
                </a>
                <span className="type-small text-muted-foreground">
                  Default branch <span className="type-code text-foreground">{workStateData.connectedRepo.defaultBranch}</span>
                </span>
              </div>
            </section>
          )}

          {/* 2. Branch */}
          {workStateData?.gitCheckoutCommand && (
            <section className="flex flex-col gap-2">
              <h4 className="type-label">2. Work on this branch</h4>
              <div className="dark flex items-center justify-between gap-3 rounded-lg border bg-background p-3 text-foreground">
                <span className="type-code flex min-w-0 items-center gap-2">
                  <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{workStateData.gitCheckoutCommand}</span>
                </span>
                <Button variant="secondary" size="sm" onClick={handleCopyCommand} className="shrink-0">
                  {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </section>
          )}

          {/* 3. Submit */}
          {workStateData?.connectedRepo && (
            <section className="flex flex-col gap-3">
              <h4 className="type-label">3. Submit your pull request</h4>
              <form onSubmit={handleSubmitPR} className="flex flex-col gap-3">
                <Field>
                  <FieldLabel htmlFor="pr-url">Pull request URL</FieldLabel>
                  <Input
                    id="pr-url"
                    type="url"
                    placeholder="https://github.com/you/your-repo/pull/42"
                    value={prUrl}
                    onChange={(e) => setPrUrl(e.target.value)}
                    required
                    className="font-mono"
                  />
                </Field>
                <Button type="submit" disabled={submittingPr || !prUrl.trim()}>
                  {submittingPr && <Spinner data-icon="inline-start" />}
                  {submittingPr ? 'Checking and submitting' : 'Submit for review'}
                </Button>
              </form>
            </section>
          )}

          {/* Active pull request */}
          {workStateData?.pullRequest && (
            <div className="flex flex-col gap-2 rounded-lg border bg-accent p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label text-accent-foreground">Your pull request</span>
                <Badge variant="secondary">{workStateData.pullRequest.status.replace(/_/g, ' ').toLowerCase()}</Badge>
              </div>
              <a
                href={workStateData.pullRequest.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="type-small flex items-center gap-1.5 font-medium text-foreground hover:underline"
              >
                #{workStateData.pullRequest.prNumber} {workStateData.pullRequest.title}
                <ExternalLink className="size-3.5 shrink-0" />
              </a>
              <span className="type-code text-muted-foreground">
                {workStateData.pullRequest.sourceBranch} → {workStateData.pullRequest.targetBranch}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
