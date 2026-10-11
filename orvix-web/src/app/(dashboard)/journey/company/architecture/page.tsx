"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

const TYPE_CONFIG: Record<
  string,
  { label: string; bg: string; border: string; text: string; dot: string }
> = {
  GATEWAY: {
    label: "Gateway",
    bg: "bg-violet-50",
    border: "border-violet-300",
    text: "text-violet-900",
    dot: "bg-violet-500",
  },
  SERVICE: {
    label: "Service",
    bg: "bg-blue-50",
    border: "border-blue-300",
    text: "text-blue-900",
    dot: "bg-blue-500",
  },
  DATABASE: {
    label: "Database",
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    text: "text-emerald-900",
    dot: "bg-emerald-500",
  },
  CACHE: {
    label: "Cache",
    bg: "bg-amber-50",
    border: "border-amber-300",
    text: "text-amber-900",
    dot: "bg-amber-500",
  },
  MESSAGE_BROKER: {
    label: "Message Broker",
    bg: "bg-orange-50",
    border: "border-orange-300",
    text: "text-orange-900",
    dot: "bg-orange-500",
  },
  EXTERNAL: {
    label: "External",
    bg: "bg-rose-50",
    border: "border-rose-300",
    text: "text-rose-900",
    dot: "bg-rose-500",
  },
  MONITORING: {
    label: "Monitoring",
    bg: "bg-slate-50",
    border: "border-slate-300",
    text: "text-slate-900",
    dot: "bg-slate-500",
  },
  INFRASTRUCTURE: {
    label: "Infra",
    bg: "bg-cyan-50",
    border: "border-cyan-300",
    text: "text-cyan-900",
    dot: "bg-cyan-500",
  },
};

function ComponentCard({
  component,
  selected,
  onClick,
}: {
  component: Component;
  selected: boolean;
  onClick: () => void;
}) {
  const cfg = TYPE_CONFIG[component.componentType] || TYPE_CONFIG["SERVICE"];
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border-2 p-4 transition-all ${cfg.bg} ${
        selected ? cfg.border + " shadow-md scale-[1.01]" : "border-transparent hover:" + cfg.border
      }`}
    >
      <div className="flex items-center gap-2 mb-2">
        <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
        <span className={`text-[10px] font-bold uppercase tracking-widest ${cfg.text} opacity-60`}>
          {cfg.label}
        </span>
      </div>
      <p className={`font-bold text-sm leading-tight ${cfg.text}`}>{component.name}</p>
      {component.technology && (
        <p className={`text-xs mt-1 ${cfg.text} opacity-60 font-mono`}>{component.technology}</p>
      )}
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

  useEffect(() => {
    if (!selectedProductId) return;
    setLoading(true);
    setSelectedComponent(null);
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
          .filter(
            (r) =>
              r.fromId === selectedComponent.id || r.toId === selectedComponent.id
          )
          .map((r) => ({
            rel: r,
            component: arch.components.find(
              (c) =>
                c.id === (r.fromId === selectedComponent.id ? r.toId : r.fromId)
            )!,
            direction: r.fromId === selectedComponent.id ? "calls" : "called by",
          }))
      : [];

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-gray-200 border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  // Group components by type for visual layout
  const groupOrder = ["GATEWAY", "SERVICE", "DATABASE", "CACHE", "MESSAGE_BROKER", "EXTERNAL", "MONITORING", "INFRASTRUCTURE"];
  const grouped = groupOrder
    .map((type) => ({
      type,
      items: arch?.components.filter((c) => c.componentType === type) ?? [],
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Header */}
      <div className="mb-8 border-b border-gray-200 dark:border-gray-800 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          System Topology & Topology Maps
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-1">
          {arch?.productName ?? "Architecture"} — System Architecture
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          Interactive topology graph. Select any microservice or data store to inspect its dependencies and integration contracts.
        </p>
      </div>

      {/* Product tabs */}
      {products.length > 1 && (
        <div className="flex gap-2 mb-8 flex-wrap font-mono">
          {products.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedProductId(p.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider border transition-colors ${
                selectedProductId === p.id
                  ? "bg-[#266DF0] text-white border-[#266DF0] shadow-xs"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-400 font-semibold"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mb-8">
        {Object.entries(TYPE_CONFIG).map(([type, cfg]) => {
          const hasItems = arch?.components.some((c) => c.componentType === type);
          if (!hasItems) return null;
          return (
            <div key={type} className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                {cfg.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Architecture Grid */}
        <div className="lg:col-span-2">
          <div className="space-y-6">
            {grouped.map(({ type, items }) => {
              const cfg = TYPE_CONFIG[type];
              return (
                <div key={type}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${cfg.text} opacity-70`}>
                    {cfg.label}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {items.map((c) => (
                      <ComponentCard
                        key={c.id}
                        component={c}
                        selected={selectedComponent?.id === c.id}
                        onClick={() =>
                          setSelectedComponent(
                            selectedComponent?.id === c.id ? null : c
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Relationships Overview */}
          {arch && arch.relationships.length > 0 && (
            <div className="mt-8">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                System Flow
              </h2>
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-2">
                {arch.relationships.map((r, i) => {
                  const from = arch.components.find((c) => c.id === r.fromId);
                  const to = arch.components.find((c) => c.id === r.toId);
                  if (!from || !to) return null;
                  const fromCfg = TYPE_CONFIG[from.componentType];
                  const toCfg = TYPE_CONFIG[to.componentType];
                  return (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <span className={`font-bold ${fromCfg?.text ?? "text-gray-800"}`}>
                        {from.name}
                      </span>
                      <span className="text-gray-400 text-xs">
                        {r.label ? `— ${r.label} →` : "→"}
                      </span>
                      <span className={`font-bold ${toCfg?.text ?? "text-gray-800"}`}>
                        {to.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Component Detail */}
        <div>
          {selectedComponent ? (
            <div className="sticky top-24">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                Component Detail
              </h2>
              {(() => {
                const cfg = TYPE_CONFIG[selectedComponent.componentType];
                return (
                  <div
                    className={`rounded-2xl border-2 p-5 ${cfg?.bg ?? "bg-white"} ${cfg?.border ?? "border-gray-200"}`}
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`w-3 h-3 rounded-full ${cfg?.dot ?? "bg-gray-400"}`} />
                      <span
                        className={`text-[10px] font-bold uppercase tracking-widest ${cfg?.text ?? "text-gray-600"} opacity-60`}
                      >
                        {cfg?.label ?? selectedComponent.componentType}
                      </span>
                    </div>
                    <h3 className={`text-xl font-bold mb-2 ${cfg?.text ?? "text-gray-900"}`}>
                      {selectedComponent.name}
                    </h3>
                    {selectedComponent.technology && (
                      <p
                        className={`text-xs font-mono mb-3 ${cfg?.text ?? "text-gray-700"} opacity-70`}
                      >
                        {selectedComponent.technology}
                      </p>
                    )}
                    {selectedComponent.description && (
                      <p className={`text-sm leading-relaxed ${cfg?.text ?? "text-gray-700"}`}>
                        {selectedComponent.description}
                      </p>
                    )}

                    {connectedComponents.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-black/10">
                        <p
                          className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${cfg?.text ?? "text-gray-600"} opacity-60`}
                        >
                          Connections
                        </p>
                        <ul className="space-y-2">
                          {connectedComponents.map((conn, i) => {
                            const connCfg = TYPE_CONFIG[conn.component?.componentType];
                            return (
                              <li key={i} className="flex items-start gap-2 text-xs">
                                <span className={`mt-0.5 font-bold ${cfg?.text ?? "text-gray-600"} opacity-50`}>
                                  {conn.direction === "calls" ? "→" : "←"}
                                </span>
                                <div>
                                  <span
                                    className={`font-bold ${connCfg?.text ?? "text-gray-800"}`}
                                  >
                                    {conn.component?.name}
                                  </span>
                                  {conn.rel.label && (
                                    <span className={`ml-1 opacity-60 ${cfg?.text ?? "text-gray-600"}`}>
                                      ({conn.rel.label})
                                    </span>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="sticky top-24">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                Component Detail
              </h2>
              <div className="bg-gray-50 border border-gray-200 border-dashed rounded-2xl p-8 text-center">
                <p className="text-sm text-gray-400">
                  Select a component to see its role and connections.
                </p>
              </div>

              {/* Quick links */}
              <div className="mt-6 space-y-2">
                <Link
                  href="/journey/company/product"
                  className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium hover:border-gray-300 transition-colors"
                >
                  <span>Product Overview</span>
                  <span className="text-gray-400">→</span>
                </Link>
                <Link
                  href="/journey/workspace"
                  className="flex items-center justify-between w-full bg-black text-white rounded-xl px-4 py-3 text-sm font-bold hover:bg-gray-900 transition-colors"
                >
                  <span>Go to Assignment</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
