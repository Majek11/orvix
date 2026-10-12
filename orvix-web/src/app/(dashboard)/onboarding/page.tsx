"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

const QUESTIONS: Record<number, string> = {
  1: "Which technologies excite you?",
  2: "What kind of engineering problems do you enjoy solving?",
  3: "Which industries interest you most?",
  4: "What best describes your backend experience?",
};

const TECHNOLOGIES = ["Java", "NodeJS", "Python", "Go", "Kotlin", "TypeScript", "Rust", "C++"];
const INTERESTS = [
  "APIs", "Payments", "Authentication", "Distributed Systems",
  "Infrastructure", "Notifications", "Messaging Systems",
  "Data Engineering", "Real-time Systems", "Microservices"
];
const INDUSTRIES = [
  "FinTech", "Healthcare", "Media", "Cloud Infrastructure",
  "Artificial Intelligence", "E-commerce", "Supply Chain"
];
const EXPERIENCES = ["Beginner", "Intermediate", "Advanced"];

interface OnboardingResult {
  companyName?: string;
  role?: string;
  teamName?: string;
  sprintTitle?: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  
  const [step, setStep] = useState(0); // 0 = check status, 1-4 = questions, 5 = generating, 6 = result
  
  const [selectedTechs, setSelectedTechs] = useState<string[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [experienceLevel, setExperienceLevel] = useState<string>("");
  
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchWithAuth("/journey/onboarding/status")
      .then((res) => {
        if (res.completed) {
          router.push("/journey/workspace");
        } else {
          setStep(1);
        }
      })
      .catch((err) => {
        if (err.message.includes("failed") || err.message.includes("token")) {
          router.push("/login");
        } else {
          setError(err.message);
        }
      });
  }, [router]);

  const toggleSelection = (setter: React.Dispatch<React.SetStateAction<string[]>>, current: string[], item: string) => {
    if (current.includes(item)) {
      setter(current.filter((i) => i !== item));
    } else {
      setter([...current, item]);
    }
  };

  const submitProfile = async () => {
    setStep(5);
    try {
      const res = await fetchWithAuth("/journey/onboarding", {
        method: "POST",
        body: JSON.stringify({
          technologies: selectedTechs,
          interests: selectedInterests,
          industries: selectedIndustries,
          experienceLevel
        })
      });
      setResult(res);
      
      // Record milestones
      await Promise.all([
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "onboarding_completed" }) }).catch(() => {}),
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "company_joined" }) }).catch(() => {}),
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "sprint_started" }) }).catch(() => {})
      ]);
      
      // Simulate "Finding your Engineering World..." immersion delay
      setTimeout(() => setStep(6), 2500);
    } catch (e) {
      setError((e instanceof Error && e.message) || "Failed to build profile");
      setStep(4); // Back to last step
    }
  };

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </div>
    );
  }

  if (step === 0) {
    return <div className="flex-1" />;
  }

  if (step === 5) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <Spinner className="size-6 text-primary" />
        <h2 className="type-h3">Finding your engineering world</h2>
        <p className="type-body text-muted-foreground">Matching your profile with Orvix companies.</p>
      </div>
    );
  }

  if (step === 6) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <Card className="w-full max-w-md">
          <CardHeader className="items-start">
            <span className="mb-2 grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
              <Sparkles className="size-5" />
            </span>
            <CardTitle className="type-h2">You&apos;re in</CardTitle>
            <CardDescription className="type-body">
              You&apos;ve joined <span className="font-medium text-foreground">{result?.companyName}</span>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col divide-y rounded-lg border">
              {[
                { label: "Role", value: result?.role },
                { label: "Team", value: result?.teamName },
                { label: "First sprint", value: result?.sprintTitle },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="type-small text-muted-foreground">{row.label}</dt>
                  <dd className="type-small text-right font-medium text-foreground">{row.value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
          <CardFooter>
            <Button size="lg" className="w-full" onClick={() => router.push("/journey/workspace")}>
              Start your first sprint
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const options =
    step === 1 ? TECHNOLOGIES : step === 2 ? INTERESTS : step === 3 ? INDUSTRIES : EXPERIENCES;
  const isSelected = (item: string) =>
    step === 1
      ? selectedTechs.includes(item)
      : step === 2
        ? selectedInterests.includes(item)
        : step === 3
          ? selectedIndustries.includes(item)
          : experienceLevel === item;
  const toggle = (item: string) => {
    if (step === 1) toggleSelection(setSelectedTechs, selectedTechs, item);
    else if (step === 2) toggleSelection(setSelectedInterests, selectedInterests, item);
    else if (step === 3) toggleSelection(setSelectedIndustries, selectedIndustries, item);
    else setExperienceLevel(item);
  };
  const canContinue = !(
    (step === 1 && selectedTechs.length === 0) ||
    (step === 2 && selectedInterests.length === 0) ||
    (step === 3 && selectedIndustries.length === 0) ||
    (step === 4 && !experienceLevel)
  );

  // The Steps UI
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-4 py-12 sm:py-20">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="type-small text-muted-foreground">Step {step} of 4</span>
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={cn("h-1 rounded-full", n <= step ? "bg-primary" : "bg-border")} />
            ))}
          </div>
        </div>
        <h1 className="type-h1">{QUESTIONS[step]}</h1>
        <p className="type-body text-muted-foreground">
          {step === 4 ? "Pick one." : "Pick as many as you like. You can change these later."}
        </p>
      </div>

      <div className={cn("flex gap-2.5", step === 4 ? "flex-col" : "flex-wrap")}>
        {options.map((item) => {
          const selected = isSelected(item);
          return (
            <Button
              key={item}
              variant={selected ? "default" : "outline"}
              size={step === 4 ? "xl" : "lg"}
              aria-pressed={selected}
              onClick={() => toggle(item)}
              className={cn(step === 4 && "w-full justify-start")}
            >
              {item}
            </Button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t pt-6">
        <Button variant="ghost" onClick={() => setStep(step - 1)} disabled={step === 1} className={cn(step === 1 && "invisible")}>
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <Button
          size="lg"
          onClick={() => {
            if (step === 4) submitProfile();
            else setStep(step + 1);
          }}
          disabled={!canContinue}
        >
          {step === 4 ? "Build my profile" : "Continue"}
        </Button>
      </div>
    </div>
  );
}
