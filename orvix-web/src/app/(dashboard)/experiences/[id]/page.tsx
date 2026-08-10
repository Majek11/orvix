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
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState({ difficulty: 3, realism: 3, clarity: 3, notes: "" });
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  useEffect(() => {
    fetchWithAuth(`/experiences/${experienceId}`)
      .then(data => {
        setExperience(data);
        if (!data.completed) {
          fetchWithAuth("/journey/milestone", { 
            method: "POST", 
            body: JSON.stringify({ milestone: "work_opened", resourceId: experienceId }) 
          }).catch(() => {});
        }
      })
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
      
      // Record milestone
      await fetchWithAuth("/journey/milestone", { 
        method: "POST", 
        body: JSON.stringify({ milestone: "work_submitted", resourceId: experienceId }) 
      }).catch(() => {});
      
      // Work submitted. Next, show the feedback modal.
      setShowFeedback(true);
    } catch (err: any) {
      setError("We couldn't submit your work right now. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingFeedback(true);
    try {
      await fetchWithAuth("/journey/feedback", {
        method: "POST",
        body: JSON.stringify({
          workId: experienceId,
          difficulty: feedback.difficulty,
          realism: feedback.realism,
          clarity: feedback.clarity,
          notes: feedback.notes
        })
      });
      router.push('/welcome');
    } catch (err) {
      // even if feedback fails, proceed
      router.push('/welcome');
    }
  };

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-red-500 font-medium bg-red-50 p-6 rounded-lg border border-red-100">{error}</div>
      </div>
    );
  }

  if (!experience) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Loading your sprint...</div>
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
      
      {/* Feedback Modal */}
      {showFeedback && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-8 shadow-2xl">
            <h2 className="text-2xl font-medium tracking-tight mb-2">How did this engineering experience feel?</h2>
            <p className="text-sm text-gray-500 mb-8">Your feedback helps us calibrate the realism of our scenarios.</p>
            
            <form onSubmit={handleFeedbackSubmit} className="space-y-6">
              {[
                { label: "Difficulty", key: "difficulty" as const },
                { label: "Realism", key: "realism" as const },
                { label: "Clarity", key: "clarity" as const }
              ].map((metric) => (
                <div key={metric.key} className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase tracking-widest text-gray-700">{metric.label}</span>
                  <div className="flex space-x-2">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setFeedback(prev => ({ ...prev, [metric.key]: val }))}
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors
                          ${feedback[metric.key] === val ? "bg-[#266DF0] text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              
              <div className="pt-4">
                <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500 block mb-2">Optional Notes</label>
                <textarea 
                  value={feedback.notes}
                  onChange={(e) => setFeedback(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Any specific thoughts?"
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm focus:outline-none focus:ring-1 focus:ring-[#266DF0]"
                  rows={3}
                />
              </div>

              <div className="pt-6">
                <button 
                  type="submit" 
                  disabled={isSubmittingFeedback}
                  className="w-full bg-black text-white py-4 rounded-full text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors disabled:opacity-50"
                >
                  {isSubmittingFeedback ? "Saving..." : "Submit Feedback"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
