"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock } from "lucide-react";
import { fetchEngineerSessions, BookedSession, TOPIC_LABELS } from "@/lib/mentorshipApi";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/billingApi";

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

export default function EngineerSessionsPage({ searchParams }: { searchParams?: Promise<{ confirmed?: string }> }) {
  const resolvedParams = searchParams ? use(searchParams) : undefined;
  const isConfirmed = resolvedParams?.confirmed === "true";

  const [sessions, setSessions] = useState<BookedSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEngineerSessions()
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
        title="My sessions"
        description="Your upcoming and past sessions with mentors."
        actions={
          <Link href="/mentors" className={cn(buttonVariants())}>
            Find a mentor
          </Link>
        }
      />

      {isConfirmed && (
        <Alert>
          <CheckCircle2 />
          <AlertTitle>Session booked</AlertTitle>
          <AlertDescription>Your mentor only sees the information you chose to share.</AlertDescription>
        </Alert>
      )}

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
            <EmptyTitle>No sessions yet</EmptyTitle>
            <EmptyDescription>Book a mentor when you want a second opinion on architecture, trade-offs or your code.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/mentors" className={cn(buttonVariants({ variant: "outline" }))}>
              Browse mentors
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
                  <SessionCard key={session.id} session={session} formatDate={formatDate} formatTime={formatTime} />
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
                  <SessionCard key={session.id} session={session} formatDate={formatDate} formatTime={formatTime} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageBody>
  );
}

function SessionCard({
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
            <Badge variant={statusVariant(session.status)}>
              {session.paymentStatus === "AWAITING" ? "Awaiting payment" : humanize(session.status)}
            </Badge>
            {session.paymentStatus === "REFUNDED" && <Badge variant="outline">Refunded</Badge>}
            {session.priceMinor && session.currency && session.paymentStatus === "PAID" && (
              <Badge variant="outline">Paid {formatMoney(session.priceMinor, session.currency)}</Badge>
            )}
          </div>
          <h3 className="type-h3 text-foreground">Session with {session.mentorName}</h3>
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
          {session.context && <p className="type-small line-clamp-2 text-muted-foreground">&ldquo;{session.context}&rdquo;</p>}
        </div>

        {session.status === "SCHEDULED" && (
          <Link href={`/meet/${session.id}`} className={cn(buttonVariants(), "shrink-0")}>
            Join session
          </Link>
        )}
        {session.paymentUrl && (
          <a href={session.paymentUrl} className={cn(buttonVariants(), "shrink-0")}>
            Pay {session.priceMinor && session.currency ? formatMoney(session.priceMinor, session.currency) : "now"}
          </a>
        )}
      </CardContent>
    </Card>
  );
}
