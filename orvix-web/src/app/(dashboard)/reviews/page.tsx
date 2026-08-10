"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface PendingReview {
  submissionId: string;
  experienceTitle: string;
  experiencePrompt: string;
  submissionContent: string;
  submittedAt: string;
}

interface ReceivedReview {
  reviewId: string;
  experienceTitle: string;
  submissionContent: string;
  feedback: string;
  reviewedAt: string;
}

export default function ReviewsPage() {
  const [activeTab, setActiveTab] = useState<'pending' | 'received'>('pending');
  const [pending, setPending] = useState<PendingReview[]>([]);
  const [received, setReceived] = useState<ReceivedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasTrackedReview, setHasTrackedReview] = useState(false);
  const router = useRouter();

  useEffect(() => {
    Promise.all([
      fetchWithAuth('/reviews/pending'),
      fetchWithAuth('/reviews/received')
    ])
    .then(([pendingData, receivedData]) => {
      setPending(pendingData);
      setReceived(receivedData);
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

  useEffect(() => {
    if (activeTab === 'received' && received.length > 0 && !hasTrackedReview) {
      fetchWithAuth("/journey/milestone", {
        method: "POST",
        body: JSON.stringify({ milestone: "review_received", resourceId: received[0].reviewId })
      }).catch(() => {});
      setHasTrackedReview(true);
    }
  }, [activeTab, received, hasTrackedReview]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Fetching engineering feedback...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto px-8 pt-16 pb-24">
      <div className="flex items-end justify-between mb-12 border-b border-gray-200 pb-4">
        <h1 className="text-4xl font-medium tracking-tight">Engineering Feedback</h1>
        
        <div className="flex items-center space-x-8">
          <button 
            onClick={() => setActiveTab('pending')}
            className={`text-xs font-bold tracking-widest uppercase transition-colors ${activeTab === 'pending' ? 'text-[#266DF0]' : 'text-gray-400 hover:text-black'}`}
          >
            Pending Reviews {pending.length > 0 && `(${pending.length})`}
          </button>
          <button 
            onClick={() => setActiveTab('received')}
            className={`text-xs font-bold tracking-widest uppercase transition-colors ${activeTab === 'received' ? 'text-[#266DF0]' : 'text-gray-400 hover:text-black'}`}
          >
            Received Feedback
          </button>
        </div>
      </div>

      {activeTab === 'pending' && (
        <div className="space-y-6">
          {pending.length === 0 ? (
            <div className="p-12 text-center border border-gray-200 text-gray-500 bg-gray-50 rounded-lg">
              No submissions are currently awaiting your review.
            </div>
          ) : (
            pending.map(p => (
              <div key={p.submissionId} className="border border-gray-200 p-8 hover:border-[#266DF0] transition-colors bg-white rounded-xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#266DF0] mb-2">Needs Review</div>
                  <h2 className="text-2xl font-medium tracking-tight mb-2">{p.experienceTitle}</h2>
                  <p className="text-sm text-gray-500 line-clamp-2 max-w-2xl">{p.submissionContent}</p>
                </div>
                <Link 
                  href={`/reviews/${p.submissionId}`}
                  className="shrink-0 bg-black text-white px-6 py-3 rounded-md text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-colors"
                >
                  REVIEW ARCHITECTURE
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'received' && (
        <div className="space-y-12">
          {received.length === 0 ? (
            <div className="p-12 text-center border border-gray-200 text-gray-500 font-medium bg-gray-50 rounded-lg max-w-2xl mx-auto">
              Complete engineering work to receive your first review.
            </div>
          ) : (
            received.map(r => (
              <div key={r.reviewId} className="border-l-4 border-[#266DF0] pl-8 py-2">
                <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">
                  Feedback on: {r.experienceTitle}
                </div>
                <div className="bg-gray-50 p-6 rounded-lg mb-6 border border-gray-100">
                  <div className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">Your Submission</div>
                  <p className="text-sm text-gray-600 whitespace-pre-wrap font-mono leading-relaxed">{r.submissionContent}</p>
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-[#266DF0] mb-4">Engineer Feedback</div>
                  <p className="text-lg text-gray-800 leading-relaxed whitespace-pre-wrap">{r.feedback}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
