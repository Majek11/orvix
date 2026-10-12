"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { History } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { ResumeJourney } from "@/components/ResumeJourney";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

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

  const header = (
    <PageHeader
      title="Activity"
      description="Everything you have worked on, in order: decisions, code contributions and reviews."
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  return (
    <PageBody className="max-w-4xl">
      {header}

      <ResumeJourney />

      {events.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <History />
            </EmptyMedia>
            <EmptyTitle>No activity yet</EmptyTitle>
            <EmptyDescription>Finish your first sprint and your work will start appearing here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ol className="relative ml-1.5 flex flex-col gap-10 border-l pb-2">
          {events.map((event) => {
            const date = new Date(event.createdAt).toLocaleDateString(undefined, {
              month: 'long',
              day: 'numeric',
              year: 'numeric'
            });

            return (
              <li key={event.id} className="relative pl-7">
                <span
                  className={cn(
                    "absolute -left-[5px] top-1.5 size-2.5 rounded-full ring-4 ring-background",
                    event.eventType === 'RECEIVED_REVIEW' ? "bg-primary" : "bg-foreground"
                  )}
                />
                <div className="flex flex-col gap-1">
                  <span className="type-small text-muted-foreground">{date}</span>
                  <h3 className="type-h3 text-foreground">{event.title}</h3>
                  <p className="type-body max-w-prose text-muted-foreground">{event.description}</p>
                </div>
              </li>
            );
          })}
          <li className="relative pl-7">
            <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full border bg-background ring-4 ring-background" />
            <span className="type-small text-muted-foreground">Your journey began</span>
          </li>
        </ol>
      )}
    </PageBody>
  );
}
