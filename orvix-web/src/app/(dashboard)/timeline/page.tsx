"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import { ResumeJourney } from "@/components/ResumeJourney";
interface TimelineEvent {
  id: string;
  eventType: string;
  title: string;
  description: string;
  createdAt: string;
}

export default function TimelinePage() {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth('/timeline')
      .then(data => {
        setEvents(data);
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
        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Fetching engineering notes...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 pt-6 md:pt-10 pb-24">
      <div className="mb-10 border-b border-gray-200 dark:border-gray-800 pb-6">
        <p className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#266DF0] mb-1">
          Activity Stream & Portfolio
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-1">
          Timeline & Activity
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          A chronological narrative of your architectural decisions, code contributions, and peer reviews.
        </p>
      </div>

      <ResumeJourney />

      <div className="relative border-l border-gray-200 ml-4 space-y-12 pb-8">
        {events.length === 0 ? (
          <div className="pl-8 text-gray-500 font-medium max-w-sm">
            Finish your first sprint to begin building your engineering portfolio.
          </div>
        ) : (
          events.map((event, index) => {
            const date = new Date(event.createdAt).toLocaleDateString(undefined, { 
              month: 'long', 
              day: 'numeric', 
              year: 'numeric' 
            });

            return (
              <div key={event.id} className="relative pl-8 group">
                {/* Node */}
                <div className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white transition-colors
                  ${event.eventType === 'RECEIVED_REVIEW' ? 'bg-[#266DF0]' : 'bg-black'}
                `} />

                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">{date}</span>
                  <h3 className="text-xl font-medium tracking-tight mb-2 text-gray-900 group-hover:text-[#266DF0] transition-colors">{event.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed max-w-prose">{event.description}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
      
      {events.length > 0 && (
        <div className="ml-4 pl-8 pt-8">
          <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
            Journey Began
          </div>
        </div>
      )}
    </div>
  );
}
