"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 pt-8 pb-24">
      {/* Header */}
      <div className="mb-8 border-b border-gray-200 dark:border-gray-800 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Product & Domain Specifications
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-1">
          {selected?.name || "Product Context"}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          Product specifications, business goals, target user Personas, and technical constraints.
        </p>
      </div>

      {products.length > 1 && (
        <div className="flex gap-2 mb-8 flex-wrap font-mono">
          {products.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider border transition-colors ${
                selected?.id === p.id
                  ? "bg-[#266DF0] text-white border-[#266DF0] shadow-xs"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-400 font-semibold"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-2">{selected.name}</h1>
              <p className="text-gray-500 text-lg leading-relaxed">{selected.description}</p>
            </div>

            {selected.businessPurpose && (
              <section>
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">
                  Business Purpose
                </h2>
                <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                  <p className="text-gray-800 leading-relaxed">{selected.businessPurpose}</p>
                </div>
              </section>
            )}

            {selected.targetUsers && (
              <section>
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">
                  Users
                </h2>
                <p className="text-gray-700 leading-relaxed">{selected.targetUsers}</p>
              </section>
            )}

            {selected.technicalContext && (
              <section>
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-blue-500 mb-3">
                  Technical Context
                </h2>
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 font-mono text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {selected.technicalContext}
                </div>
              </section>
            )}

            {selected.architectureOverview && (
              <section>
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">
                  Architecture Overview
                </h2>
                <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                  <p className="text-gray-800 leading-relaxed">{selected.architectureOverview}</p>
                </div>
                <div className="mt-3">
                  <Link
                    href="/journey/company/architecture"
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-600 hover:text-blue-800"
                  >
                    Explore Full Architecture →
                  </Link>
                </div>
              </section>
            )}
          </div>

          <div className="space-y-6">
            {selected.constraints.length > 0 && (
              <section>
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                  Engineering Constraints
                </h2>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <ul className="space-y-3">
                    {selected.constraints.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-amber-900">
                        <span className="shrink-0 font-bold text-amber-500">→</span>
                        <span className="leading-relaxed">{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            <section>
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-4">
                Navigation
              </h2>
              <div className="space-y-2">
                <Link
                  href="/journey/company/architecture"
                  className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium hover:border-gray-300 transition-colors"
                >
                  <span>View Architecture</span>
                  <span className="text-gray-400">→</span>
                </Link>
                <Link
                  href="/journey/workspace"
                  className="flex items-center justify-between w-full bg-[#266DF0] text-white rounded-xl px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider hover:bg-blue-600 transition-colors shadow-xs"
                >
                  <span>Go to Assignment</span>
                  <span>→</span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
