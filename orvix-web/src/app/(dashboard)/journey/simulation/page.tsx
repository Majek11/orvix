"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import EngineerCompetencySummaryCard from "@/components/competency/EngineerCompetencySummaryCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError, fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

function humanize(value: string) {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface SimulationData {
  company: {
    name: string;
    industry: string;
  };
  team: {
    name: string;
  };
  sprint: {
    title: string;
    goal: string;
  };
  assignment: {
    taskTitle: string;
    difficulty: string;
  };
}

export default function SimulationPage() {
  const [data, setData] = useState<SimulationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth('/journey/simulation')
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch((err: unknown) => {
        // No simulation assigned yet: choose a company first. Expired sessions are handled by fetchWithAuth.
        if (err instanceof ApiError && err.status === 404) {
          router.push('/journey/catalog');
          return;
        }
        setError(err instanceof Error ? err.message : "Unknown error");
        setLoading(false);
      });
  }, [router]);

  if (loading) {
    return (
      <PageBody>
        <Skeleton className="h-16 w-2/3 rounded-xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  if (error) {
    return (
      <PageBody>
        <Alert variant="destructive">
          <AlertDescription>The simulation could not load: {error}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  if (!data) return null;

  return (
    <PageBody>
      <PageHeader title={`Welcome to ${data.company.name}`} description={`${data.company.industry} simulation`} />

      <EngineerCompetencySummaryCard />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardDescription>Your team</CardDescription>
              <CardTitle>{data.team.name}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Current sprint</CardDescription>
              <CardTitle>{data.sprint.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="type-body text-muted-foreground">{data.sprint.goal}</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-primary/40">
          <CardHeader>
            <CardDescription>Your assignment</CardDescription>
            <CardTitle className="type-h3">{data.assignment.taskTitle}</CardTitle>
          </CardHeader>
          <CardContent className="flex-1">
            <Badge variant="secondary">{humanize(data.assignment.difficulty)}</Badge>
          </CardContent>
          <CardFooter className="flex flex-col items-start gap-2">
            <Link href="/journey/workspace" className={cn(buttonVariants())}>
              Open workspace
              <ArrowRight data-icon="inline-end" />
            </Link>
          </CardFooter>
        </Card>
      </div>
    </PageBody>
  );
}
