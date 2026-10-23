"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, GitPullRequest, MessageSquare } from "lucide-react";
import { PageBody } from "@/components/app/PageHeader";
import { GitHubWorkflowManager } from "@/components/github/GitHubWorkflowManager";
import { StarterRepositoryCard } from "@/components/github/StarterRepositoryCard";
import { EngineerReviewPanel } from "@/components/review/EngineerReviewPanel";
import { PeerReviewPanel } from "@/components/review/PeerReviewPanel";
import EngineeringMentorPanel from "@/components/mentor/EngineeringMentorPanel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

const humanise = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "spec", label: "Specification" },
  { id: "repo", label: "Environment" },
  { id: "workflow", label: "Pull request and review" },
  { id: "mentor", label: "Mentor" },
];

interface WorkspaceData {
  id?: string;
  company: {
    name: string;
    teamName: string;
  };
  product?: {
    name: string;
    description: string;
  };
  repository?: {
    name: string;
    language: string;
    framework: string;
  };
  assignment: {
    category: string;
    title: string;
    description: string;
    businessContext: string;
    engineeringContext: string;
    requirements: string;
    estimatedMinutes: number;
    difficulty: string;
    acceptanceCriteria: string[];
    engineeringNotes: string[];
    completionRequirements: string[];
  };
  /** currentFinished: approved or merged. nextTitle: the ticket "Start next ticket" gives, or null when none is left. */
  next?: { currentFinished: boolean; nextTitle: string | null };
}

type WorkspaceTab = "spec" | "repo" | "workflow" | "mentor";

export default function WorkspacePage() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("spec");
  const [completedCriteria, setCompletedCriteria] = useState<Record<number, boolean>>({});
  const [startingNext, setStartingNext] = useState(false);
  const [workflowVersion, setWorkflowVersion] = useState(0);
  const [nextError, setNextError] = useState("");
  const router = useRouter();

  const startNextTicket = async () => {
    setStartingNext(true);
    setNextError("");
    try {
      const res = await fetchWithAuth<WorkspaceData>("/journey/workspace/next", { method: "POST" });
      setData(res);
      setCompletedCriteria({});
      setActiveTab("spec");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setNextError((err instanceof Error && err.message) || "Your next ticket couldn't be started.");
    } finally {
      setStartingNext(false);
    }
  };

  useEffect(() => {
    fetchWithAuth('/journey/workspace')
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch(err => {
        if (err.message.includes('failed') || err.message.includes('token')) {
          router.push('/login');
        } else {
          setError(err.message);
          setLoading(false);
        }
      });
  }, [router]);

  const toggleCriteria = (index: number) => {
    setCompletedCriteria(prev => ({ ...prev, [index]: !prev[index] }));
  };

  if (loading) {
    return (
      <PageBody>
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-5 w-2/3" />
        <div className="grid grid-cols-1 gap-6 pt-2 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  if (error) {
    return (
      <PageBody className="max-w-3xl">
        <Alert variant="destructive">
          <AlertTitle>Your workspace couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Link href="/journey/catalog" className={cn(buttonVariants({ variant: "outline" }), "self-start")}>
          Browse tracks
        </Link>
      </PageBody>
    );
  }

  if (!data) return null;

  const totalCriteria = data.assignment.acceptanceCriteria.length;
  const doneCriteriaCount = Object.values(completedCriteria).filter(Boolean).length;
  const percentDone = totalCriteria ? Math.round((doneCriteriaCount / totalCriteria) * 100) : 0;

  return (
    // Keyed by assignment: moving to the next ticket remounts the PR, review and mentor panels.
    <PageBody key={data.id}>
      {data.next?.currentFinished && (
        <Alert className="border-success/40">
          <CheckCircle2 className="text-success" />
          <AlertTitle>This ticket is done</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            {data.next.nextTitle ? (
              <>
                <span>
                  Your next ticket at {data.company.name} is ready: <span className="font-medium text-foreground">{data.next.nextTitle}</span>
                </span>
                <Button className="self-start" onClick={startNextTicket} disabled={startingNext}>
                  {startingNext ? "Starting…" : "Start next ticket"}
                  <ArrowRight data-icon="inline-end" />
                </Button>
                {nextError && <span className="text-destructive">{nextError}</span>}
              </>
            ) : (
              <>
                <span>
                  You&apos;ve finished every ticket at {data.company.name} for now. New tickets are on the way; meanwhile, try a
                  scenario or a production incident.
                </span>
                <span className="flex flex-wrap gap-2">
                  <Link href="/experiences" className={buttonVariants({ variant: "outline", size: "sm" })}>Scenarios</Link>
                  <Link href="/incidents" className={buttonVariants({ variant: "outline", size: "sm" })}>Incidents</Link>
                </span>
              </>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Assignment header */}
      <div className="flex flex-col gap-4 border-b pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{humanise(data.assignment.category)}</Badge>
              <Badge variant="secondary">
                {humanise(data.assignment.difficulty)}, about {data.assignment.estimatedMinutes} min
              </Badge>
              <span className="type-small text-muted-foreground">
                {data.company.name}, {data.company.teamName}
              </span>
            </div>
            <h1 className="type-h2">{data.assignment.title}</h1>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" onClick={() => setActiveTab("mentor")}>
              <MessageSquare data-icon="inline-start" />
              AI mentor
            </Button>
            <Button onClick={() => setActiveTab("workflow")}>
              <GitPullRequest data-icon="inline-start" />
              Pull request
            </Button>
          </div>
        </div>

        <p className="type-body max-w-3xl text-muted-foreground">{data.assignment.description}</p>

        {totalCriteria > 0 && (
          <div className="flex items-center gap-3">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={percentDone}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Acceptance criteria met"
            >
              <div className="h-full bg-primary transition-[width] duration-300 ease-snappy" style={{ width: `${percentDone}%` }} />
            </div>
            <span className="type-small shrink-0 text-muted-foreground">
              {doneCriteriaCount} of {totalCriteria} criteria met
            </span>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as WorkspaceTab)} className="gap-6">
        <TabsList className="h-auto w-full max-w-full justify-start overflow-x-auto sm:w-fit">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="flex-none px-3 py-1.5">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Specification */}
        <TabsContent value="spec">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
              {totalCriteria > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Acceptance criteria</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="flex flex-col gap-2">
                      {data.assignment.acceptanceCriteria.map((ac, idx) => {
                        const isChecked = !!completedCriteria[idx];
                        return (
                          <li key={idx}>
                            <label
                              className={cn(
                                "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                                isChecked ? "border-success/30 bg-success-soft" : "bg-surface hover:border-foreground/20"
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleCriteria(idx)}
                                className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--primary)]"
                              />
                              <span className={cn("type-small", isChecked && "text-muted-foreground line-through")}>{ac}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Business context</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="type-body whitespace-pre-wrap">{data.assignment.businessContext}</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Engineering context</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="type-body whitespace-pre-wrap rounded-lg bg-surface p-4">{data.assignment.engineeringContext}</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Requirements</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="type-body whitespace-pre-wrap">{data.assignment.requirements}</p>
                </CardContent>
              </Card>
            </div>

            <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
              {data.assignment.completionRequirements.length > 0 && (
                <Card className="bg-accent">
                  <CardHeader>
                    <CardTitle className="text-accent-foreground">Definition of done</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="flex flex-col gap-2">
                      {data.assignment.completionRequirements.map((cr, idx) => (
                        <li key={idx} className="type-small flex items-start gap-2 text-accent-foreground">
                          <Check className="mt-0.5 size-3.5 shrink-0" />
                          <span>{cr}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {data.assignment.engineeringNotes.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Team notes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="flex flex-col gap-3">
                      {data.assignment.engineeringNotes.map((note, idx) => {
                        const [role, content] = note.split(": ");
                        return (
                          <li key={idx} className="flex flex-col gap-0.5 border-l-2 pl-3">
                            {content && <span className="type-label">{role}</span>}
                            <span className="type-small whitespace-pre-wrap text-muted-foreground">{content || role}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Environment */}
        <TabsContent value="repo">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Company and product</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="flex flex-col divide-y">
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="type-small text-muted-foreground">Company</dt>
                    <dd className="type-small font-medium">{data.company.name}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2">
                    <dt className="type-small text-muted-foreground">Team</dt>
                    <dd className="type-small font-medium">{data.company.teamName}</dd>
                  </div>
                  {data.product && (
                    <div className="flex flex-col gap-1 py-2">
                      <div className="flex justify-between gap-4">
                        <dt className="type-small text-muted-foreground">Product</dt>
                        <dd className="type-small font-medium">{data.product.name}</dd>
                      </div>
                      <p className="type-small text-muted-foreground">{data.product.description}</p>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>

            {data.repository && (
              <Card>
                <CardHeader>
                  <CardTitle>Repository</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <dl className="flex flex-col divide-y">
                    <div className="flex justify-between gap-4 py-2">
                      <dt className="type-small text-muted-foreground">Name</dt>
                      <dd className="type-code">{data.repository.name}</dd>
                    </div>
                    <div className="flex justify-between gap-4 py-2">
                      <dt className="type-small text-muted-foreground">Language</dt>
                      <dd className="type-small font-medium">{data.repository.language}</dd>
                    </div>
                    <div className="flex justify-between gap-4 py-2">
                      <dt className="type-small text-muted-foreground">Framework</dt>
                      <dd className="type-small font-medium">{data.repository.framework}</dd>
                    </div>
                  </dl>
                  <div className="flex flex-col gap-1.5">
                    <span className="type-label">Example commands for this simulated repository</span>
                    <pre className="type-code dark overflow-x-auto rounded-lg border bg-background p-3 text-foreground">
                      {`git clone https://github.com/${data.company.name.toLowerCase()}/${data.repository.name}.git\ngit checkout -b feature/${data.assignment.title.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Pull request and review */}
        <TabsContent value="workflow">
          {data.id ? (
            <div className="flex flex-col gap-8">
              <StarterRepositoryCard onLinked={() => setWorkflowVersion((v) => v + 1)} />
              {/* Remounted when a starter repository is linked, so it picks the new repository up. */}
              <GitHubWorkflowManager key={workflowVersion} assignmentId={data.id} />
              <section className="flex flex-col gap-4 border-t pt-6">
                <h2 className="type-h3">Review and feedback</h2>
                <EngineerReviewPanel assignmentId={data.id} />
              </section>
              <section className="flex flex-col gap-4 border-t pt-6">
                <PeerReviewPanel assignmentId={data.id} />
              </section>
            </div>
          ) : (
            <Card className="items-center p-8 text-center">
              <CardTitle>Submit your work</CardTitle>
              <p className="type-small max-w-md text-muted-foreground">
                When your changes are ready, open a simulated pull request to get reviewer feedback.
              </p>
              <Link href="/journey/workspace/pull-request" className={buttonVariants()}>
                Open a pull request
              </Link>
            </Card>
          )}
        </TabsContent>

        {/* Mentor */}
        <TabsContent value="mentor">
          {data.id ? (
            <EngineeringMentorPanel assignmentId={data.id} companyName={data.company.name} productName={data.product?.name} />
          ) : (
            <p className="type-small rounded-xl border border-dashed p-8 text-center text-muted-foreground">
              The mentor becomes available once this assignment is active.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </PageBody>
  );
}
