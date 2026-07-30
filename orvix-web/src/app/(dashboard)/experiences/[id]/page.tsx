"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";

interface ExperienceDetails {
  id: string;
  title: string;
  prompt: string;
  completed: boolean;
  submittedContent: string | null;
}

export default function ExperienceDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const experienceId = params.id as string;
  
  const [experience, setExperience] = useState<ExperienceDetails | null>(null);
  const [reflection, setReflection] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchWithAuth(`/experiences/${experienceId}`)
      .then(data => setExperience(data))
      .catch(err => setError(err.message));
  }, [experienceId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflection.trim()) return;
    
    setIsSubmitting(true);
    setError("");
    
    try {
      await fetchWithAuth(`/experiences/${experienceId}/submissions`, {
        method: "POST",
        body: JSON.stringify({ content: reflection }),
      });
      
      // Navigate back to welcome page on success
      router.push('/welcome');
    } catch (err: any) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-red-500 font-medium">Error: {error}</div>
      </div>
    );
  }

  if (!experience) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Loading Scenario...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-white text-black font-sans flex flex-col min-h-screen">
      
      {/* Immersive Experience Header Bar */}
      <div className="w-full bg-white border-b border-gray-100 px-8 py-4 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => router.push('/experiences')}
            className="text-gray-400 hover:text-black transition-colors"
            title="Exit Scenario"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6"/>
            </svg>
          </button>
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
          <span className="font-bold tracking-widest uppercase text-[10px] text-gray-500">ACTIVE SCENARIO</span>
        </div>
        <div className="font-bold tracking-widest uppercase text-[10px] text-[#266DF0]">
          15:00 REMAINING
        </div>
      </div>

      <div className="w-full max-w-prose mx-auto mt-16 px-6 pb-24">
        
        {/* Experience Brief */}
        <div className="mb-16">
          <h1 className="text-[10px] tracking-widest text-gray-400 uppercase font-bold mb-4">
            Brief
          </h1>
          <p className="text-3xl font-medium tracking-tight leading-snug mb-8">
            {experience.title}
          </p>
          <div className="prose prose-lg text-gray-600 prose-p:leading-relaxed whitespace-pre-wrap">
            {experience.prompt}
          </div>
        </div>

        {/* Experience Interaction */}
        {experience.completed ? (
          <div className="border-t border-gray-100 pt-10">
            <h3 className="text-sm font-bold uppercase tracking-widest text-green-600 block mb-6">
              Scenario Completed
            </h3>
            <div className="p-8 bg-gray-50 border border-gray-100 text-gray-700 whitespace-pre-wrap rounded-lg">
              {experience.submittedContent}
            </div>
            <div className="mt-8">
              <button 
                onClick={() => router.push('/experiences')}
                className="bg-black text-white px-6 py-2 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors"
              >
                BACK TO SCENARIOS
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="border-t border-gray-100 pt-10">
              <label htmlFor="reflection" className="text-sm font-bold uppercase tracking-widest text-[#266DF0] block mb-4">
                Your Architecture Reflection
              </label>
              <p className="text-sm text-gray-500 mb-6">Detail your immediate mitigation plan and your long-term architectural proposal. Focus on trade-offs.</p>
                
              <Textarea
                id="reflection"
                placeholder="Begin drafting your technical proposal..."
                className="min-h-[300px] text-base p-6 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[#266DF0] focus:border-[#266DF0] focus:bg-white resize-y leading-relaxed transition-all shadow-inner rounded-lg"
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                required
              />
            </div>

            <div className="flex justify-end pt-4">
              <button 
                type="submit" 
                disabled={isSubmitting || !reflection.trim()}
                className="bg-[#266DF0] text-white px-8 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors flex items-center space-x-2 shadow-[0_4px_14px_0_rgb(38,109,240,0.39)] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                <span>{isSubmitting ? "SUBMITTING..." : "SUBMIT RESPONSE"}</span>
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}
