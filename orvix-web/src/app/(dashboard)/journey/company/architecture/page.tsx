"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Boxes,
  ChevronRight,
  Database,
  Globe,
  MousePointerClick,
  Network,
  Server,
  Workflow,
  Zap,
} from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

interface Component {
  id: string;
  name: string;
  componentType: string;
  description: string;
  technology: string;
}

interface Relationship {
  fromId: string;
  toId: string;
  relationshipType: string;
  label: string;
}

interface ArchView {
  productId: string;
  productName: string;
  components: Component[];
  relationships: Relationship[];
}

interface Product {
  id: string;
  name: string;
}

// Types are told apart by icon and label; colour is reserved for state.
const TYPE_CONFIG: Record<string, { label: string; icon: LucideIcon }> = {
  GATEWAY: { label: "Gateway", icon: Network },
  SERVICE: { label: "Service", icon: Server },
  DATABASE: { label: "Database", icon: Database },
  CACHE: { label: "Cache", icon: Zap },
  MESSAGE_BROKER: { label: "Message broker", icon: Workflow },
  EXTERNAL: { label: "External", icon: Globe },
  MONITORING: { label: "Monitoring", icon: Activity },
  INFRASTRUCTURE: { label: "Infrastructure", icon: Boxes },
};

function typeOf(component?: Component) {
  return TYPE_CONFIG[component?.componentType ?? ""] ?? TYPE_CONFIG.SERVICE;
}

function ComponentCard({
  component,
  selected,
  onClick,
}: {
  component: Component;
  selected: boolean;
  onClick: () => void;
}) {
  const { icon: Icon } = typeOf(component);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40",
        selected && "border-primary ring-3 ring-primary/15"
      )}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="type-label text-foreground">{component.name}</span>
        {component.technology && <span className="type-code truncate text-muted-foreground">{component.technology}</span>}
      </span>
    </button>
  );
}

export default function ArchitecturePage() {
  const [arch, setArch] = useState<ArchView | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedComponent, setSelectedComponent] = useState<Component | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth("/company/products")
      .then((res: { id: string; name: string }[]) => {
        setProducts(res);
        if (res.length > 0) {
          setSelectedProductId(res[0].id);
        } else {
          setLoading(false);
        }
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

  // Switching product resets the view; the effect below only fetches.
  const selectProduct = (productId: string) => {
    if (productId === selectedProductId) return;
    setLoading(true);
    setSelectedComponent(null);
    setSelectedProductId(productId);
  };

  useEffect(() => {
    if (!selectedProductId) return;
    fetchWithAuth(`/products/${selectedProductId}/architecture`)
      .then((res: ArchView) => {
        setArch(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to load architecture");
        setLoading(false);
      });
  }, [selectedProductId]);

  const connectedComponents =
    selectedComponent && arch
      ? arch.relationships
          .filter((r) => r.fromId === selectedComponent.id || r.toId === selectedComponent.id)
          .map((r) => ({
            rel: r,
            component: arch.components.find((c) => c.id === (r.fromId === selectedComponent.id ? r.toId : r.fromId))!,
            direction: r.fromId === selectedComponent.id ? "calls" : "called by",
          }))
      : [];

  const header = (
    <PageHeader
      title={arch?.productName ? `${arch.productName} architecture` : "Architecture"}
      description="Services, data stores and the dependencies between them. Select a component to see what it talks to."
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
        {header}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[74px] w-full rounded-xl" />
            ))}
          </div>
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
          <AlertTitle>Couldn&apos;t load the architecture</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }

  if (!arch || arch.components.length === 0) {
    return (
      <PageBody>
        {header}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Network />
            </EmptyMedia>
            <EmptyTitle>No architecture mapped yet</EmptyTitle>
            <EmptyDescription>Components appear here once your company&apos;s products are set up.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageBody>
    );
  }

  const groupOrder = ["GATEWAY", "SERVICE", "DATABASE", "CACHE", "MESSAGE_BROKER", "EXTERNAL", "MONITORING", "INFRASTRUCTURE"];
  const grouped = groupOrder
    .map((type) => ({ type, items: arch.components.filter((c) => c.componentType === type) }))
    .filter((g) => g.items.length > 0);

  const selectedType = typeOf(selectedComponent ?? undefined);
  const SelectedIcon = selectedType.icon;

  return (
    <PageBody>
      {header}

      {products.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Product">
          {products.map((p) => (
            <Button
              key={p.id}
              size="sm"
              variant={selectedProductId === p.id ? "default" : "outline"}
              onClick={() => selectProduct(p.id)}
              aria-pressed={selectedProductId === p.id}
            >
              {p.name}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-8 lg:col-span-2">
          {grouped.map(({ type, items }) => (
            <section key={type} className="flex flex-col gap-3">
              <h2 className="type-label text-muted-foreground">{TYPE_CONFIG[type].label}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {items.map((c) => (
                  <ComponentCard
                    key={c.id}
                    component={c}
                    selected={selectedComponent?.id === c.id}
                    onClick={() => setSelectedComponent(selectedComponent?.id === c.id ? null : c)}
                  />
                ))}
              </div>
            </section>
          ))}

          {arch.relationships.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">How requests flow</h2>
              <ul className="flex flex-col divide-y rounded-xl border bg-card">
                {arch.relationships.map((r, i) => {
                  const from = arch.components.find((c) => c.id === r.fromId);
                  const to = arch.components.find((c) => c.id === r.toId);
                  if (!from || !to) return null;
                  return (
                    <li key={i} className="type-small flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5">
                      <span className="font-medium text-foreground">{from.name}</span>
                      <ArrowRight className="size-3.5 text-muted-foreground" />
                      <span className="font-medium text-foreground">{to.name}</span>
                      {r.label && <span className="text-muted-foreground">{r.label}</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          {selectedComponent ? (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <SelectedIcon className="size-4 text-muted-foreground" />
                  <Badge variant="secondary">{selectedType.label}</Badge>
                </div>
                <CardTitle>{selectedComponent.name}</CardTitle>
                {selectedComponent.technology && (
                  <CardDescription className="type-code">{selectedComponent.technology}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {selectedComponent.description && <p className="type-body text-muted-foreground">{selectedComponent.description}</p>}
                {connectedComponents.length > 0 && (
                  <>
                    <Separator />
                    <div className="flex flex-col gap-2">
                      <span className="type-label">Connections</span>
                      <ul className="flex flex-col gap-2">
                        {connectedComponents.map((conn, i) => (
                          <li key={i} className="type-small flex items-start gap-2">
                            {conn.direction === "calls" ? (
                              <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                            ) : (
                              <ArrowLeft className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                            )}
                            <span>
                              <span className="font-medium text-foreground">{conn.component?.name}</span>
                              <span className="text-muted-foreground">
                                {" "}
                                {conn.direction}
                                {conn.rel.label ? ` · ${conn.rel.label}` : ""}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MousePointerClick />
                </EmptyMedia>
                <EmptyTitle>Select a component</EmptyTitle>
                <EmptyDescription>See its role and what it connects to.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}

          <div className="flex flex-col divide-y rounded-xl border bg-card">
            <Link href="/journey/company/product" className="type-small flex items-center justify-between px-4 py-3 text-foreground transition-colors hover:bg-muted">
              Products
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
