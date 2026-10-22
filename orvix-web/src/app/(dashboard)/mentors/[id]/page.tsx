"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, UserX } from "lucide-react";
import { fetchMentorById, HumanMentor } from "@/lib/mentorshipApi";
import { fetchWithAuth } from "@/lib/api";
import { PageBody } from "@/components/app/PageHeader";
import { initialsOf } from "@/components/navigation/Sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/billingApi";

export default function MentorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [mentor, setMentor] = useState<HumanMentor | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchMentorById(id),
      fetchWithAuth("/auth/me")
        .then((res: { id?: string; userId?: string }) => res.id || res.userId)
        .catch(() => null),
    ])
      .then(([m, userId]) => {
        setMentor(m);
        setCurrentUserId(userId ?? null);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const backLink = (
    <Link href="/mentors" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-start")}>
      <ArrowLeft data-icon="inline-start" />
      Mentors
    </Link>
  );

  if (loading) {
    return (
      <PageBody className="max-w-4xl">
        <div className="flex items-center gap-4 border-b pb-6">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <Skeleton className="h-40 w-full rounded-xl" />
      </PageBody>
    );
  }

  if (!mentor) {
    return (
      <PageBody className="max-w-4xl">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserX />
            </EmptyMedia>
            <EmptyTitle>Mentor not found</EmptyTitle>
            <EmptyDescription>This profile may have been unpublished.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/mentors" className={cn(buttonVariants({ variant: "outline" }))}>
              Back to mentors
            </Link>
          </EmptyContent>
        </Empty>
      </PageBody>
    );
  }

  const isSelf = currentUserId === mentor.userId;
  const roleLine = [mentor.role, mentor.company].filter(Boolean).join(" at ");

  const action = isSelf ? (
    <Link href="/mentor/scheduling" className={cn(buttonVariants({ variant: "outline" }))}>
      Manage your scheduling
    </Link>
  ) : mentor.canBook ? (
    <Link href={`/mentors/${mentor.id}/book`} className={cn(buttonVariants())}>
      Book a session
    </Link>
  ) : (
    <Badge variant="secondary">Booking isn&apos;t available yet</Badge>
  );

  return (
    <PageBody className="max-w-4xl">
      {backLink}
      <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="size-14">
            <AvatarFallback className="text-base">{initialsOf(mentor.mentorName)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="type-h2 text-foreground">{mentor.mentorName}</h1>
            {roleLine && <p className="type-body text-muted-foreground">{roleLine}</p>}
            <div className="flex flex-wrap items-center gap-2">
              {mentor.yearsExperience > 0 && <span className="type-small text-muted-foreground">{mentor.yearsExperience}+ years experience</span>}
              {mentor.canBook && <Badge variant="success">Bookable</Badge>}
              <Badge variant="outline">
                {mentor.sessionPriceMinor ? `${formatMoney(mentor.sessionPriceMinor, "NGN")} per session` : "Free sessions"}
              </Badge>
            </div>
          </div>
        </div>
        <div className="shrink-0">{action}</div>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="type-h3">About</h2>
        <p className="type-body whitespace-pre-line text-muted-foreground">
          {mentor.bio || mentor.headline || "This mentor hasn't written a bio yet."}
        </p>
      </section>

      {mentor.expertise.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="type-h3">Topics</h2>
          <div className="flex flex-wrap gap-2">
            {mentor.expertise.map((topic) => (
              <Badge key={topic} variant="outline">
                {topic}
              </Badge>
            ))}
          </div>
        </section>
      )}

      <Card>
        <CardContent className="flex items-start gap-3">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="type-small text-muted-foreground">
            Sessions are scheduled through the mentor&apos;s calendar. You pick a time that works for you both, and your mentor
            sees your recent work before you meet.
          </p>
        </CardContent>
      </Card>
    </PageBody>
  );
}
