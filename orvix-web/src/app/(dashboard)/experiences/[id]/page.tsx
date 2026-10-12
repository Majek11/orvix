"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { PageBody } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ExperienceDetails {
  id: string;
  title: string;
  prompt: string;
  completed: boolean;
  submittedContent: string | null;
}

export default function ExperienceDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const experienceId = params.id as string;
  
  const [experience, setExperience] = useState<ExperienceDetails | null>(null);
  const [reflection, setReflection] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState({ difficulty: 3, realism: 3, clarity: 3, notes: "" });
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  useEffect(() => {
    fetchWithAuth(`/experiences/${experienceId}`)
      .then(data => {
        setExperience(data);
        if (!data.completed) {
          fetchWithAuth("/journey/milestone", { 
            method: "POST", 
            body: JSON.stringify({ milestone: "work_opened", resourceId: experienceId }) 
          }).catch(() => {});
        }
      })
      .catch(err => setError(err.message));
  }, [experienceId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflection.trim()) return;
    
    setIsSubmitting(true);
    setError("");
    
    try {
      await fetchWithAuth(`/experiences/${experienceId}/submissions`, {
        method: "POST",
        body: JSON.stringify({ content: reflection }),
      });
      
      // Record milestone
      await fetchWithAuth("/journey/milestone", { 
        method: "POST", 
        body: JSON.stringify({ milestone: "work_submitted", resourceId: experienceId }) 
      }).catch(() => {});
      
      // Work submitted. Next, show the feedback modal.
      setShowFeedback(true);
    } catch {
      setError("We couldn't submit your work right now. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingFeedback(true);
    try {
      await fetchWithAuth("/journey/feedback", {
        method: "POST",
        body: JSON.stringify({
          workId: experienceId,
          difficulty: feedback.difficulty,
          realism: feedback.realism,
          clarity: feedback.clarity,
          notes: feedback.notes
        })
      });
      router.push('/welcome');
    } catch {
      // even if feedback fails, proceed
      router.push('/welcome');
    }
  };

  if (error) {
    return (
      <PageBody className="max-w-3xl">
        <Alert variant="destructive">
          <AlertTitle>This scenario couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Link href="/experiences" className={cn(buttonVariants({ variant: "outline" }), "self-start")}>
          <ArrowLeft data-icon="inline-start" />
          Back to scenarios
        </Link>
      </PageBody>
    );
  }

  if (!experience) {
    return (
      <PageBody className="max-w-3xl">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </PageBody>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="sticky top-14 z-10 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/experiences" className="type-small flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Scenarios
          </Link>
          <Badge variant={experience.completed ? "success" : "secondary"}>{experience.completed ? "Completed" : "In progress"}</Badge>
        </div>
      </div>

      <PageBody className="max-w-3xl gap-10 pb-24">
        <section className="flex flex-col gap-4">
          <span className="type-small text-muted-foreground">Brief</span>
          <h1 className="type-h1">{experience.title}</h1>
          <p className="type-lead whitespace-pre-wrap text-muted-foreground">{experience.prompt}</p>
        </section>

        {experience.completed ? (
          <section className="flex flex-col gap-4 border-t pt-8">
            <h2 className="type-h3 flex items-center gap-2">
              <CheckCircle2 className="size-4 text-success" />
              Your submission
            </h2>
            <div className="type-body whitespace-pre-wrap rounded-xl border bg-surface p-6">{experience.submittedContent}</div>
            <Link href="/experiences" className={cn(buttonVariants({ variant: "outline" }), "self-start")}>
              Back to scenarios
            </Link>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 border-t pt-8">
            <Field>
              <FieldLabel htmlFor="reflection" className="type-h3">
                Your response
              </FieldLabel>
              <FieldDescription>
                Describe your immediate mitigation and your longer-term design. Explain the trade-offs you are making.
              </FieldDescription>
              <Textarea
                id="reflection"
                placeholder="Start with what you would do in the first hour…"
                className="type-body min-h-[300px] resize-y p-4"
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" size="lg" className="self-end" disabled={isSubmitting || !reflection.trim()}>
              {isSubmitting && <Spinner data-icon="inline-start" />}
              {isSubmitting ? "Submitting" : "Submit response"}
            </Button>
          </form>
        )}
      </PageBody>

      {/* Feedback, shown once after submitting */}
      {showFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="feedback-title" className="flex w-full max-w-lg flex-col gap-6 rounded-2xl border bg-popover p-6 text-popover-foreground shadow-lg sm:p-8">
            <div className="flex flex-col gap-1.5">
              <h2 id="feedback-title" className="type-h2">How did this scenario feel?</h2>
              <p className="type-small text-muted-foreground">Your answers help us tune how realistic and clear scenarios are.</p>
            </div>

            <form onSubmit={handleFeedbackSubmit} className="flex flex-col gap-5">
              {[
                { label: "Difficulty", key: "difficulty" as const },
                { label: "Realism", key: "realism" as const },
                { label: "Clarity", key: "clarity" as const },
              ].map((metric) => (
                <div key={metric.key} className="flex items-center justify-between gap-4">
                  <span className="type-label">{metric.label}</span>
                  <div className="flex gap-1.5" role="group" aria-label={`${metric.label} from 1 to 5`}>
                    {[1, 2, 3, 4, 5].map((val) => (
                      <Button
                        key={val}
                        type="button"
                        size="icon-sm"
                        variant={feedback[metric.key] === val ? "default" : "secondary"}
                        className="rounded-full"
                        aria-pressed={feedback[metric.key] === val}
                        onClick={() => setFeedback((prev) => ({ ...prev, [metric.key]: val }))}
                      >
                        {val}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}

              <Field>
                <FieldLabel htmlFor="feedback-notes">Notes (optional)</FieldLabel>
                <Textarea
                  id="feedback-notes"
                  value={feedback.notes}
                  onChange={(e) => setFeedback((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Anything that felt off or especially useful?"
                  rows={3}
                />
              </Field>

              <Button type="submit" size="lg" disabled={isSubmittingFeedback}>
                {isSubmittingFeedback && <Spinner data-icon="inline-start" />}
                {isSubmittingFeedback ? "Saving" : "Send feedback"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
