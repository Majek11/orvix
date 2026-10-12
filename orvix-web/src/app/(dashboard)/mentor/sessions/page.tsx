"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock } from "lucide-react";
import { fetchMentorSessions, BookedSession, TOPIC_LABELS } from "@/lib/mentorshipApi";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

/** "SCHEDULED" → "Scheduled". */
function humanize(value: string) {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function statusVariant(status: string): "success" | "destructive" | "secondary" {
  if (status === "SCHEDULED") return "success";
  if (status === "CANCELLED") return "destructive";
  return "secondary";
}

export default function MentorSessionsPage() {
  const [sessions, setSessions] = useState<BookedSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMentorSessions()
      .then(setSessions)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const upcoming = sessions.filter((s) => s.status === "SCHEDULED" || s.status === "PENDING");
  const past = sessions.filter((s) => s.status !== "SCHEDULED" && s.status !== "PENDING");

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    } catch {
      return isoString;
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    } catch {
      return isoString;
    }
  };

  return (
    <PageBody className="max-w-5xl">
      <PageHeader
        title="Mentor sessions"
        description="Sessions engineers have booked with you, with the context they chose to share."
        actions={
          <Link href="/mentor/scheduling" className={cn(buttonVariants({ variant: "outline" }))}>
            Scheduling settings
          </Link>
        }
      />

      {loading ? (
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarDays />
            </EmptyMedia>
            <EmptyTitle>No sessions booked yet</EmptyTitle>
            <EmptyDescription>Connect your calendar and publish your profile so engineers can book you.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/mentor/scheduling" className={cn(buttonVariants({ variant: "outline" }))}>
              Open mentor hub
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3">
            <h2 className="type-h3">Upcoming {upcoming.length > 0 && <span className="text-muted-foreground">({upcoming.length})</span>}</h2>
            {upcoming.length === 0 ? (
              <p className="type-body text-muted-foreground">No upcoming sessions scheduled.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {upcoming.map((session) => (
                  <MentorSessionCard key={session.id} session={session} formatDate={formatDate} formatTime={formatTime} />
                ))}
              </div>
            )}
          </section>

          {past.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">
                Past <span className="text-muted-foreground">({past.length})</span>
              </h2>
              <div className="flex flex-col gap-3">
                {past.map((session) => (
                  <MentorSessionCard key={session.id} session={session} formatDate={formatDate} formatTime={formatTime} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageBody>
  );
}

function MentorSessionCard({
  session,
  formatDate,
  formatTime,
}: {
  session: BookedSession;
  formatDate: (s: string) => string;
  formatTime: (s: string) => string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{TOPIC_LABELS[session.topic] || humanize(session.topic)}</Badge>
            <Badge variant={statusVariant(session.status)}>{humanize(session.status)}</Badge>
          </div>
          <h3 className="type-h3 text-foreground">Session with {session.engineerName}</h3>
          <div className="type-small flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              {formatDate(session.scheduledStart)}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              {formatTime(session.scheduledStart)} to {formatTime(session.scheduledEnd)} ({session.timezone})
            </span>
          </div>
          {session.context && (
            <div className="flex flex-col gap-1 rounded-lg bg-surface p-3">
              <span className="type-label">Their note</span>
              <p className="type-small text-muted-foreground">&ldquo;{session.context}&rdquo;</p>
            </div>
          )}
        </div>

        {session.status === "SCHEDULED" && (
          <Link href={`/meet/${session.id}`} className={cn(buttonVariants(), "shrink-0")}>
            Join session
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
