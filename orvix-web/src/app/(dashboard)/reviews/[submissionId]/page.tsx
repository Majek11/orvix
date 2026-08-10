"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";

interface PendingReview {
  submissionId: string;
  experienceTitle: string;
  experiencePrompt: string;
  submissionContent: string;
  submittedAt: string;
}

export default function ReviewSubmissionPage() {
  const router = useRouter();
  const params = useParams();
  const submissionId = params.submissionId as string;
  
  const [submission, setSubmission] = useState<PendingReview | null>(null);
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchWithAuth(`/reviews/pending`)
      .then((data: PendingReview[]) => {
        const found = data.find(s => s.submissionId === submissionId);
        if (found) {
          setSubmission(found);
        } else {
          setError("Submission not found or already reviewed.");
        }
      })
      .catch(err => setError(err.message));
  }, [submissionId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;
    
    setIsSubmitting(true);
    setError("");
    
    try {
      await fetchWithAuth(`/reviews/submissions/${submissionId}`, {
        method: "POST",
        body: JSON.stringify({ feedback }),
      });
      
      router.push('/reviews');
    } catch (err: any) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center flex-col">
        <div className="text-red-500 font-medium mb-6">Error: {error}</div>
        <button onClick={() => router.push('/reviews')} className="text-xs font-bold tracking-widest uppercase hover:underline">
          Return to Reviews
        </button>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Fetching engineering notes...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-white text-black font-sans flex flex-col min-h-screen">
      
      {/* Immersive Header */}
      <div className="w-full bg-white border-b border-gray-100 px-8 py-4 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => router.push('/reviews')}
            className="text-gray-400 hover:text-black transition-colors"
            title="Exit Review"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6"/>
            </svg>
          </button>
          <div className="w-2 h-2 rounded-full bg-[#266DF0] animate-pulse"></div>
          <span className="font-bold tracking-widest uppercase text-[10px] text-gray-500">PEER REVIEW ACTIVE</span>
        </div>
      </div>

      <div className="w-full max-w-4xl mx-auto mt-16 px-6 pb-24 grid grid-cols-1 md:grid-cols-2 gap-16">
        
        {/* Left: Original Context */}
        <div>
          <div className="mb-12">
            <h1 className="text-[10px] tracking-widest text-gray-400 uppercase font-bold mb-4">
              Original Scenario
            </h1>
            <h2 className="text-2xl font-medium tracking-tight mb-4">
              {submission.experienceTitle}
            </h2>
            <div className="prose prose-sm text-gray-500 whitespace-pre-wrap">
              {submission.experiencePrompt}
            </div>
          </div>
          
          <div>
            <h1 className="text-[10px] tracking-widest text-[#266DF0] uppercase font-bold mb-4">
              Proposed Architecture
            </h1>
            <div className="bg-gray-50 border border-gray-100 p-6 rounded-lg text-sm text-gray-800 whitespace-pre-wrap font-mono leading-relaxed">
              {submission.submissionContent}
            </div>
          </div>
        </div>

        {/* Right: Feedback Form */}
        <div>
          <form onSubmit={handleSubmit} className="space-y-6 sticky top-24">
            <div>
              <label htmlFor="feedback" className="text-sm font-bold uppercase tracking-widest text-black block mb-4">
                Your Feedback
              </label>
              <p className="text-sm text-gray-500 mb-6">Critique this proposal. Point out trade-offs, potential bottlenecks, or security flaws they might have missed.</p>
                
              <Textarea
                id="feedback"
                placeholder="Write your technical feedback here..."
                className="min-h-[400px] text-base p-6 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[#266DF0] focus:border-[#266DF0] focus:bg-white resize-y leading-relaxed transition-all shadow-inner rounded-lg"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                required
              />
            </div>

            <div className="flex justify-end pt-4">
              <button 
                type="submit" 
                disabled={isSubmitting || !feedback.trim()}
                className="bg-black text-white px-8 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors flex items-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed w-full justify-center"
              >
                <span>{isSubmitting ? "SUBMITTING..." : "SUBMIT FEEDBACK"}</span>
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
}
