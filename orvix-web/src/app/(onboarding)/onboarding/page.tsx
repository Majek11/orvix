"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { AuthShell } from "@/components/app/AuthShell";
import { CompanyMark } from "@/components/company/CompanyMark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { fetchWithAuth } from "@/lib/api";
import { logout } from "@/lib/logout";
import { invalidateMe } from "@/lib/me";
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
  "FinTech", "Artificial Intelligence", "Healthcare", "E-commerce", "Media", "Cloud Infrastructure",
  "Supply Chain", "Mobility", "Education", "Cybersecurity", "Energy"
];
const EXPERIENCES = ["Beginner", "Intermediate", "Advanced"];

interface OnboardingResult {
  companyName?: string;
  role?: string;
  teamName?: string;
  sprintTitle?: string;
  brandColor?: string | null;
  tagline?: string | null;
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
          router.push("/today");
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
      // The app's onboarding gate reads /auth/me; drop the cached "not onboarded" answer.
      invalidateMe();
      
      // Record milestones
      await Promise.all([
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "onboarding_completed" }) }).catch(() => {}),
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "company_joined" }) }).catch(() => {}),
        fetchWithAuth("/journey/milestone", { method: "POST", body: JSON.stringify({ milestone: "sprint_started" }) }).catch(() => {})
      ]);
      
      // The "finding your world" screen shows only while the requests above are in flight.
      setStep(6);
    } catch (e) {
      setError((e instanceof Error && e.message) || "Failed to build profile");
      setStep(4); // Back to last step
    }
  };

  const logOut = (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        await logout();
        router.push("/");
      }}
    >
      Log out
    </Button>
  );

  if (error) {
    return (
      <AuthShell panel="onboarding" headerAction={logOut}>
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </AuthShell>
    );
  }

  if (step === 0) {
    return <AuthShell panel="onboarding">{null}</AuthShell>;
  }

  if (step === 5) {
    return (
      <AuthShell panel="onboarding">
        <div className="flex flex-col items-start gap-3" role="status">
          <Spinner className="size-6 text-primary" />
          <h1 className="type-h2">Finding your engineering world</h1>
          <p className="type-body text-muted-foreground">Matching your profile with Orvix companies.</p>
        </div>
      </AuthShell>
    );
  }

  if (step === 6) {
    return (
      <AuthShell panel="onboarded">
        <div className="flex flex-col gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
            <Sparkles className="size-5" />
          </span>
          <h1 className="type-h1">You&apos;re in</h1>
          <p className="type-body text-muted-foreground">Your first sprint ticket is waiting.</p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
          <CompanyMark name={result?.companyName ?? "?"} color={result?.brandColor} />
          <div className="flex min-w-0 flex-col">
            <span className="font-medium text-foreground">{result?.companyName}</span>
            {result?.tagline && <span className="type-small text-muted-foreground">{result.tagline}</span>}
          </div>
        </div>
        <dl className="flex flex-col divide-y rounded-xl border bg-card">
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
        <Button size="lg" className="w-full" onClick={() => router.push("/journey/workspace")}>
          Start your first ticket
        </Button>
      </AuthShell>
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

  return (
    <AuthShell panel="onboarding" wide headerAction={logOut}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="type-small text-muted-foreground">Question {step} of 4</span>
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={cn("h-1 rounded-full transition-colors duration-300", n <= step ? "bg-primary" : "bg-border")} />
            ))}
          </div>
        </div>
        <h1 className="type-h1">{QUESTIONS[step]}</h1>
        <p className="type-body text-muted-foreground">
          {step === 4
            ? "Pick one. It sets the level of your first role."
            : "Pick as many as you like. Your answers choose your company and first sprint."}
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
    </AuthShell>
  );
}
