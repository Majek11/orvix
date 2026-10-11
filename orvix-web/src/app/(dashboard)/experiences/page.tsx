"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, FileText } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchWithAuth } from "@/lib/api";

interface ExperienceSummary {
  id: string;
  title: string;
  completed: boolean;
}

export default function ExperiencesPage() {
  const [experiences, setExperiences] = useState<ExperienceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth('/experiences')
      .then(data => {
        setExperiences(data);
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
      title="Scenarios"
      description="Engineering situations to work through. Each one ends in a submission that gets reviewed."
    />
  );

  if (loading) {
    return (
      <PageBody>
        {header}
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[76px] w-full rounded-xl" />
          ))}
        </div>
      </PageBody>
    );
  }

  return (
    <PageBody>
      {header}
      {experiences.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>No scenarios yet</EmptyTitle>
            <EmptyDescription>Scenarios appear here once you join a track.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {experiences.map((exp) => (
            <li key={exp.id}>
              <Link
                href={`/experiences/${exp.id}`}
                className="group flex items-center gap-4 rounded-xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <FileText className="size-4" />
                </span>
                <span className="type-h3 line-clamp-2 min-w-0 flex-1 text-foreground">{exp.title}</span>
                <Badge variant={exp.completed ? "success" : "secondary"}>{exp.completed ? "Completed" : "Not started"}</Badge>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-snappy group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageBody>
  );
}
