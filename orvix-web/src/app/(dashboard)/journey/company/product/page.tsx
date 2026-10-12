"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, Package, ShieldAlert } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

interface ProductOverview {
  id: string;
  name: string;
  description: string;
  businessPurpose: string;
  targetUsers: string;
  technicalContext: string;
  architectureOverview: string;
  constraints: string[];
}

export default function ProductPage() {
  const [products, setProducts] = useState<ProductOverview[]>([]);
  const [selected, setSelected] = useState<ProductOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth("/company/products")
      .then((res: ProductOverview[]) => {
        setProducts(res);
        if (res.length > 0) setSelected(res[0]);
        setLoading(false);
      })
      .catch((err) => {
        if (err.message?.includes("401") || err.message?.includes("token")) {
          router.push("/login");
        } else {
          setError(err.message || "Failed to load products");
          setLoading(false);
        }
      });
  }, [router]);

  const header = (
    <PageHeader
      title={selected?.name ?? "Products"}
      description={selected?.description ?? "What the company builds, who it serves and the constraints its engineers work under."}
      actions={
        <Link href="/journey/company" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <ArrowLeft data-icon="inline-start" />
          Company
        </Link>
      }
    />
  );

  if (loading) {
    return (
      <PageBody>
        <div className="flex flex-col gap-3 border-b pb-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <Skeleton className="h-56 w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  if (error) {
    return (
      <PageBody>
        {header}
        <Alert variant="destructive">
          <AlertTitle>Couldn&apos;t load products</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  if (!selected) {
    return (
      <PageBody>
        {header}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Package />
            </EmptyMedia>
            <EmptyTitle>No products yet</EmptyTitle>
            <EmptyDescription>Products appear here once your company is set up.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {header}

      {products.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Product">
          {products.map((p) => (
            <Button
              key={p.id}
              size="sm"
              variant={selected.id === p.id ? "default" : "outline"}
              onClick={() => setSelected(p)}
              aria-pressed={selected.id === p.id}
            >
              {p.name}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-8 lg:col-span-2">
          {selected.businessPurpose && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Why it exists</h2>
              <Card>
                <CardContent>
                  <p className="type-body text-foreground">{selected.businessPurpose}</p>
                </CardContent>
              </Card>
            </section>
          )}

          {selected.targetUsers && (
            <section className="flex flex-col gap-2">
              <h2 className="type-h3">Who uses it</h2>
              <p className="type-body text-muted-foreground">{selected.targetUsers}</p>
            </section>
          )}

          {selected.technicalContext && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Technical context</h2>
              <div className="type-code whitespace-pre-wrap rounded-xl border bg-surface p-5 text-foreground">
                {selected.technicalContext}
              </div>
            </section>
          )}

          {selected.architectureOverview && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Architecture overview</h2>
              <Card>
                <CardContent>
                  <p className="type-body text-foreground">{selected.architectureOverview}</p>
                </CardContent>
              </Card>
              <Link href="/journey/company/architecture" className={cn(buttonVariants({ variant: "link" }), "self-start px-0")}>
                Explore the full architecture
                <ArrowRight data-icon="inline-end" />
              </Link>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          {selected.constraints.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Engineering constraints</h2>
              <div className="flex flex-col gap-3 rounded-xl border bg-alert-soft p-4">
                <span className="type-label flex items-center gap-2 text-alert-foreground">
                  <ShieldAlert className="size-4" />
                  Work within these
                </span>
                <ul className="flex flex-col gap-2">
                  {selected.constraints.map((c, i) => (
                    <li key={i} className="type-small flex items-start gap-2.5 text-foreground">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-alert" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <div className="flex flex-col divide-y rounded-xl border bg-card">
            <Link href="/journey/company/architecture" className="type-small flex items-center justify-between px-4 py-3 text-foreground transition-colors hover:bg-muted">
              Architecture
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
            <Link href="/journey/workspace" className="type-small flex items-center justify-between px-4 py-3 text-foreground transition-colors hover:bg-muted">
              Your assignment
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </div>
        </aside>
      </div>
    </PageBody>
  );
}
