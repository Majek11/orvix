"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

export default function PullRequestPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [prData, setPrData] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    branch: "feature/idempotency-fix",
    commitReference: "7f8a9b2",
    pullRequestTitle: "Fix: Add distributed lock for charge idempotency",
    pullRequestDescription: "This PR introduces a Redis-based distributed lock to ensure that requests with the same Idempotency-Key within a 24-hour window are safely rejected or returned the cached response."
  });

  const [revisionData, setRevisionData] = useState({
    commitReference: "8a9b2c3",
    notes: "Implemented feedback. Extracted TTL to config and added fallback for Redis outage."
  });

  useEffect(() => {
    // Check if PR exists
    fetchWithAuth("/journey/contributions")
      .then(async (res) => {
        if (res) {
          setPrData(res);
          await loadReviews(res.id);
        }
        setLoading(false);
      })
      .catch((err) => {
        setLoading(false);
      });
  }, []);

  const loadReviews = async (prId: string) => {
    try {
      const revs = await fetchWithAuth(`/journey/pull-requests/${prId}/reviews`);
      setReviews(revs || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    
    try {
      const result = await fetchWithAuth("/journey/contributions", {
        method: "POST",
        body: JSON.stringify(formData)
      });
      setPrData(result);
    } catch (err: any) {
      setError(err.message || "Failed to submit PR");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateReview = async () => {
    setSubmitting(true);
    try {
      await fetchWithAuth(`/journey/pull-requests/${prData.id}/reviews/simulate`, {
        method: "POST",
        body: JSON.stringify({}) // Empty body for POST
      });
      await loadReviews(prData.id);
      
      // Reload PR to get updated status
      const updatedPr = await fetchWithAuth("/journey/contributions");
      setPrData(updatedPr);
    } catch (err: any) {
      setError(err.message || "Failed to simulate review");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetchWithAuth(`/journey/pull-requests/${prData.id}/revisions`, {
        method: "POST",
        body: JSON.stringify(revisionData)
      });
      // Reload PR to get updated status
      const updatedPr = await fetchWithAuth("/journey/contributions");
      setPrData(updatedPr);
    } catch (err: any) {
      setError(err.message || "Failed to submit revision");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Preparing your workspace...</div>
      </div>
    );
  }

  if (prData) {
    const latestReview = reviews.length > 0 ? reviews[0] : null;

    return (
      <div className="flex-1 w-full max-w-4xl mx-auto px-8 pt-10 pb-24 flex flex-col md:flex-row gap-12">
        
        {/* Main PR Body */}
        <div className="w-full md:w-2/3 space-y-8">
          <div className="border-b border-gray-200 dark:border-gray-800 pb-6">
            <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
              Pull Request & Code Review
            </p>
            <div className="flex items-center space-x-3 mb-2">
              <span className={`px-2 py-0.5 text-[10px] font-mono font-extrabold uppercase tracking-widest rounded ${
                prData.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' :
                prData.status === 'CHANGES_REQUESTED' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' :
                'bg-blue-100 text-[#266DF0] dark:bg-blue-950 dark:text-blue-300'
              }`}>
                {prData.status}
              </span>
              <span className="font-mono text-xs font-semibold text-gray-500">{prData.branch}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-2">{prData.title}</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-wrap">{prData.description}</p>
          </div>

          {/* Review Section */}
          {reviews.length > 0 ? (
            <div className="space-y-6">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Review History</h2>
              {reviews.map((review, idx) => (
                <div key={review.id} className={`border rounded-xl p-6 ${idx === 0 ? 'bg-white shadow-sm border-gray-200' : 'bg-gray-50 border-gray-100 opacity-70'}`}>
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-medium">{review.reviewer}</span>
                    <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest rounded-md ${
                      review.decision === 'APPROVED' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {review.decision.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-gray-800 mb-4">{review.summary}</p>
                  
                  {review.comments && review.comments.length > 0 && (
                    <div className="space-y-3 mt-4 border-t border-gray-100 pt-4">
                      {review.comments.map((c: any) => (
                        <div key={c.id} className="bg-gray-50 p-4 rounded-md border border-gray-100 text-sm text-gray-700">
                          {c.content}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-gray-50 border border-gray-200 border-dashed rounded-xl p-12 text-center">
              <p className="text-gray-500 mb-6">No reviews yet. A senior engineer will review your code shortly.</p>
              <button 
                onClick={handleSimulateReview}
                disabled={submitting}
                className="bg-black text-white px-6 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors"
              >
                {submitting ? 'Requesting...' : 'Request Review (Simulate)'}
              </button>
            </div>
          )}

          {/* Revision Form */}
          {prData.status === 'CHANGES_REQUESTED' && (
            <div className="mt-12 bg-white border border-[#266DF0] rounded-xl p-6 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-[#266DF0]"></div>
              <h2 className="text-sm font-medium mb-4 text-[#266DF0]">Submit Revision</h2>
              <form onSubmit={handleRevision} className="space-y-4">
                <input 
                  type="text"
                  required
                  value={revisionData.commitReference}
                  onChange={e => setRevisionData({...revisionData, commitReference: e.target.value})}
                  placeholder="New Commit Hash"
                  className="w-full border border-gray-200 p-3 rounded-md text-sm font-mono focus:outline-none focus:border-[#266DF0]"
                />
                <textarea 
                  required
                  rows={3}
                  value={revisionData.notes}
                  onChange={e => setRevisionData({...revisionData, notes: e.target.value})}
                  className="w-full border border-gray-200 p-3 rounded-md text-sm focus:outline-none focus:border-[#266DF0]"
                ></textarea>
                <div className="flex justify-end">
                  <button 
                    type="submit" 
                    disabled={submitting}
                    className="bg-[#266DF0] text-white px-6 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-blue-600 transition-colors"
                  >
                    {submitting ? 'Pushing...' : 'Push Revision'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Sidebar Info */}
        <div className="w-full md:w-1/3 shrink-0">
          <div className="bg-gray-50 border border-gray-100 rounded-xl p-5 space-y-4">
            <div>
              <span className="block text-[9px] font-bold uppercase tracking-widest text-gray-400">Current Commit</span>
              <span className="font-mono text-sm">{prData.commitReference}</span>
            </div>
            
            {prData.status === 'APPROVED' ? (
              <div className="pt-6 border-t border-gray-200">
                <button 
                  onClick={() => router.push('/timeline')}
                  className="w-full bg-green-500 text-white px-4 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-green-600 transition-colors"
                >
                  Merge PR & Complete
                </button>
              </div>
            ) : prData.status === 'IN_REVIEW' && latestReview ? (
               <div className="pt-6 border-t border-gray-200">
                 <button 
                   onClick={handleSimulateReview}
                   disabled={submitting}
                   className="w-full bg-black text-white px-4 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors"
                 >
                   Request Review Again
                 </button>
               </div>
            ) : null}
          </div>
        </div>

      </div>
    );
  }

  // If NO PR Data, show Creation Form
  return (
    <div className="flex-1 w-full max-w-3xl mx-auto px-8 pt-10 pb-24">
      <div className="mb-10 border-b border-gray-200 dark:border-gray-800 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Contribution Workflow
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-1">
          Create Pull Request
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          Submit your architectural solution and implementation diff for human peer review.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {error && (
          <div className="text-red-500 text-sm bg-red-50 p-4 rounded-md border border-red-100">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Branch Name</label>
            <input 
              type="text"
              required
              value={formData.branch}
              onChange={e => setFormData({...formData, branch: e.target.value})}
              className="w-full border border-gray-200 p-3 rounded-md text-sm font-mono focus:outline-none focus:border-black"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Commit Hash</label>
            <input 
              type="text"
              required
              value={formData.commitReference}
              onChange={e => setFormData({...formData, commitReference: e.target.value})}
              className="w-full border border-gray-200 p-3 rounded-md text-sm font-mono text-gray-500 focus:outline-none focus:border-black"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Pull Request Title</label>
          <input 
            type="text"
            required
            value={formData.pullRequestTitle}
            onChange={e => setFormData({...formData, pullRequestTitle: e.target.value})}
            className="w-full border border-gray-200 p-4 rounded-md text-sm focus:outline-none focus:border-black"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Description</label>
          <textarea 
            required
            rows={8}
            value={formData.pullRequestDescription}
            onChange={e => setFormData({...formData, pullRequestDescription: e.target.value})}
            className="w-full border border-gray-200 p-4 rounded-md text-sm focus:outline-none focus:border-black resize-y"
          ></textarea>
        </div>

        <div className="pt-4 border-t border-gray-200 flex justify-end">
          <button 
            type="submit" 
            disabled={submitting}
            className="bg-black text-white px-8 py-4 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors"
          >
            {submitting ? 'Submitting PR...' : 'Submit Pull Request'}
          </button>
        </div>
      </form>
    </div>
  );
}
