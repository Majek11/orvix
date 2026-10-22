"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { initialsOf } from "@/components/navigation/Sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { fetchPublishedMentors, HumanMentor } from "@/lib/mentorshipApi";
import { formatMoney } from "@/lib/billingApi";

export default function MentorsPage() {
  const [mentors, setMentors] = useState<HumanMentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchPublishedMentors()
      .then(setMentors)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = mentors.filter((m) => {
    const q = search.toLowerCase();
    return (
      m.mentorName.toLowerCase().includes(q) ||
      (m.headline && m.headline.toLowerCase().includes(q)) ||
      (m.company && m.company.toLowerCase().includes(q)) ||
      m.expertise.some((e) => e.toLowerCase().includes(q))
    );
  });

  return (
    <PageBody>
      <PageHeader
        title="Mentors"
        description="Experienced engineers you can book for architecture, design and career guidance."
        actions={
          <>
            <Link href="/mentor/scheduling" className={cn(buttonVariants({ variant: "outline" }))}>
              Become a mentor
            </Link>
            <Link href="/sessions" className={cn(buttonVariants())}>
              My sessions
            </Link>
          </>
        }
      />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Filter by name, company or topic, for example distributed systems"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Filter mentors"
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      ) : mentors.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No mentors are listed yet</EmptyTitle>
            <EmptyDescription>Mentors appear here as they join Orvix. Are you an experienced engineer?</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/mentor/scheduling" className={cn(buttonVariants({ variant: "outline" }))}>
              Become a mentor
            </Link>
          </EmptyContent>
        </Empty>
      ) : filtered.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search />
            </EmptyMedia>
            <EmptyTitle>No mentors match &ldquo;{search}&rdquo;</EmptyTitle>
            <EmptyDescription>Try a different name, company or topic.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => setSearch("")}>
              Clear search
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mentor) => {
            const roleLine = [mentor.role, mentor.company].filter(Boolean).join(" at ");
            return (
              <li key={mentor.id}>
                <Card className="h-full">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-10">
                        <AvatarFallback>{initialsOf(mentor.mentorName)}</AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-col">
                        <CardTitle className="truncate">{mentor.mentorName}</CardTitle>
                        {roleLine && <CardDescription className="truncate">{roleLine}</CardDescription>}
                      </div>
                    </div>
                    <CardAction>
                      <Badge variant={mentor.canBook ? "success" : "secondary"}>{mentor.canBook ? "Bookable" : "Not bookable yet"}</Badge>
                      <Badge variant="outline">{mentor.sessionPriceMinor ? formatMoney(mentor.sessionPriceMinor, "NGN") : "Free"}</Badge>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-3">
                    {(mentor.headline || mentor.bio) && (
                      <p className="type-small line-clamp-3 text-muted-foreground">{mentor.headline || mentor.bio}</p>
                    )}
                    {mentor.expertise.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {mentor.expertise.map((topic) => (
                          <Badge key={topic} variant="outline">
                            {topic}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                  <CardFooter className="flex items-center justify-between gap-3">
                    <span className="type-small text-muted-foreground">
                      {mentor.yearsExperience > 0 ? `${mentor.yearsExperience}+ years experience` : ""}
                    </span>
                    <Link href={`/mentors/${mentor.id}`} className={cn(buttonVariants({ size: "sm", variant: mentor.canBook ? "default" : "outline" }))}>
                      View profile
                    </Link>
                  </CardFooter>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </PageBody>
  );
}
