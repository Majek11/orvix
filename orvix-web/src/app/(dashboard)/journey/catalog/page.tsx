"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { fetchWithAuth } from "@/lib/api";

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

  useEffect(() => {
    // Check if already enrolled
    fetchWithAuth("/journey/companies/enrolled")
      .then((res) => {
        if (res && res.name) {
          router.push("/journey/workspace");
        } else {
          router.push("/onboarding");
        }
      })
      .catch(() => {
        router.push("/onboarding");
      });
  }, [router]);

  const loadCatalog = async () => {
    try {
      const data = await fetchWithAuth("/journey/catalog");
      setCompanies(data || []);
    } catch (e) {
      setError((e instanceof Error && e.message) || "Failed to load catalog");
    } finally {
      setLoading(false);
    }
  };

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
    <PageHeader title="Tracks" description="Choose the simulated company where your engineering journey begins." />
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
          {companies.map((company) => (
            <Card key={company.id}>
              <CardHeader>
                <CardTitle>{company.name}</CardTitle>
                <CardDescription>
                  <Badge variant="secondary">{company.industry}</Badge>
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="type-body text-muted-foreground">{company.description}</p>
              </CardContent>
              <CardFooter>
                <Button className="w-full" onClick={() => handleEnroll(company.id)} disabled={enrolling !== null}>
                  {enrolling === company.id && <Spinner data-icon="inline-start" />}
                  {enrolling === company.id ? "Joining" : "Join company"}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </PageBody>
  );
}
