"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Company {
  id: string;
  name: string;
  industry: string;
  description: string;
}

export default function CatalogPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [enrolledId, setEnrolledId] = useState<string | null>(null);

  useEffect(() => {
    // List every company; mark the one the engineer already works at.
    Promise.all([
      fetchWithAuth("/journey/catalog") as Promise<Company[]>,
      // 204 (not enrolled) has no body; treat any failure here as "not enrolled".
      (fetchWithAuth("/journey/companies/enrolled") as Promise<Company | null>).catch(() => null),
    ])
      .then(([catalog, enrolled]) => {
        setCompanies(catalog || []);
        setEnrolledId(enrolled?.id ?? null);
      })
      .catch((e) => setError((e instanceof Error && e.message) || "Failed to load companies"))
      .finally(() => setLoading(false));
  }, []);

  const handleEnroll = async (companyId: string) => {
    setEnrolling(companyId);
    setError("");
    try {
      await fetchWithAuth(`/journey/companies/${companyId}/enroll`, {
        method: "POST",
        body: JSON.stringify({})
      });
      
      // Record milestones
      await Promise.all([
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "company_joined" }) }).catch(() => {}),
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "sprint_started" }) }).catch(() => {})
      ]);
      
      router.push("/journey/workspace");
    } catch (e) {
      setError((e instanceof Error && e.message) || "Failed to enroll");
      setEnrolling(null);
    }
  };

  const header = (
    <PageHeader
      title="Tracks"
      description="Simulated companies you can work at. Each has its own systems, teams and engineering challenges."
      actions={
        !enrolledId && (
          <Link href="/onboarding" className={cn(buttonVariants({ variant: "outline" }))}>
            Help me choose
          </Link>
        )
      }
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 w-full rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {header}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {companies.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No companies available</EmptyTitle>
            <EmptyDescription>New simulated companies appear here as they open.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => {
            const isMine = company.id === enrolledId;
            return (
              <Card key={company.id} className={cn(isMine && "border-primary/50")}>
                <CardHeader>
                  <CardTitle>{company.name}</CardTitle>
                  <CardDescription className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{company.industry}</Badge>
                    {isMine && <Badge>Your company</Badge>}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="type-body text-muted-foreground">{company.description}</p>
                </CardContent>
                <CardFooter className="flex flex-col items-stretch gap-2">
                  {isMine ? (
                    <Link href="/journey/workspace" className={cn(buttonVariants(), "w-full")}>
                      Open workspace
                    </Link>
                  ) : enrolledId ? (
                    <>
                      <Button variant="outline" className="w-full" disabled>
                        Join company
                      </Button>
                      <span className="type-small text-center text-muted-foreground">You work at one company at a time for now.</span>
                    </>
                  ) : (
                    <Button className="w-full" onClick={() => handleEnroll(company.id)} disabled={enrolling !== null}>
                      {enrolling === company.id && <Spinner data-icon="inline-start" />}
                      {enrolling === company.id ? "Joining" : "Join company"}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </PageBody>
  );
}
