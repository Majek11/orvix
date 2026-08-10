"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ExperienceSummary {
  id: string;
  title: string;
  completed: boolean;
}

export default function ExperiencesPage() {
  const [experiences, setExperiences] = useState<ExperienceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth('/experiences')
      .then(data => {
        setExperiences(data);
        setLoading(false);
      })
      .catch(err => {
        if (err.message.includes('failed') || err.message.includes('token')) {
          router.push('/login');
        } else {
          setLoading(false);
        }
      });
  }, [router]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Loading your sprint...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-4xl mx-auto px-8 pt-16 pb-24">
      <h1 className="text-4xl font-medium tracking-tight mb-4">Engineering Scenarios</h1>
      <p className="text-gray-500 mb-12">Select a scenario to test your architectural intuition.</p>

      <div className="grid grid-cols-1 gap-6">
        {experiences.map((exp, idx) => (
          <Link 
            href={`/experiences/${exp.id}`} 
            key={exp.id}
            className={`border p-8 transition-all duration-200 group ${exp.completed ? 'bg-gray-50 border-gray-100 hover:border-gray-300 opacity-70' : 'bg-white border-gray-200 hover:border-[#266DF0] hover:shadow-md'}`}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                Scenario {String(idx + 1).padStart(2, '0')}
              </div>
              {exp.completed ? (
                <div className="text-[10px] font-bold uppercase tracking-widest text-green-600 bg-green-50 px-2 py-1 rounded-sm">
                  Completed
                </div>
              ) : (
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] bg-blue-50 px-2 py-1 rounded-sm">
                  Available
                </div>
              )}
            </div>
            <h2 className="text-2xl font-medium tracking-tight mb-2 group-hover:text-[#266DF0] transition-colors">{exp.title}</h2>
            <p className="text-sm text-gray-500 line-clamp-2">Dive into this scenario and propose your architectural solution.</p>
          </Link>
        ))}

        {experiences.length === 0 && (
          <div className="p-12 text-center border border-gray-200 text-gray-500">
            No scenarios available yet.
          </div>
        )}
      </div>
    </div>
  );
}
