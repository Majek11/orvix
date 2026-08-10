"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
    } catch (e: any) {
      setError(e.message || "Failed to load catalog");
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
    } catch (e: any) {
      setError(e.message || "Failed to enroll");
      setEnrolling(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Assigning your engineering team...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-8 pt-6 md:pt-10 pb-24">
      <div className="mb-10 border-b border-gray-200 pb-6">
        <h1 className="text-3xl font-medium tracking-tight mb-2">The Orvix Universe</h1>
        <p className="text-gray-500 text-sm">Choose where your engineering journey begins.</p>
      </div>

      {error && (
        <div className="mb-8 text-red-500 text-sm bg-red-50 p-4 rounded-md border border-red-100">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {companies.map((company) => (
          <div key={company.id} className="bg-white border border-gray-200 rounded-xl p-6 flex flex-col shadow-sm hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-medium">{company.name}</h2>
              <span className="px-2 py-1 bg-gray-100 text-gray-600 text-[9px] font-bold uppercase tracking-widest rounded-md">
                {company.industry}
              </span>
            </div>
            <p className="text-sm text-gray-600 mb-8 flex-1">{company.description}</p>
            <button 
              onClick={() => handleEnroll(company.id)}
              disabled={enrolling !== null}
              className={`w-full py-3 rounded-md text-xs font-bold tracking-widest uppercase transition-colors ${
                enrolling === company.id 
                  ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                  : 'bg-black text-white hover:bg-gray-800'
              }`}
            >
              {enrolling === company.id ? 'Joining...' : 'Join Company'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
