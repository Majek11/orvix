"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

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

export default function OnboardingPage() {
  const router = useRouter();
  
  const [step, setStep] = useState(0); // 0 = check status, 1-4 = questions, 5 = generating, 6 = result
  
  const [selectedTechs, setSelectedTechs] = useState<string[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [experienceLevel, setExperienceLevel] = useState<string>("");
  
  const [result, setResult] = useState<any>(null);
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

  const toggleSelection = (setter: any, current: string[], item: string) => {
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
    } catch (e: any) {
      setError(e.message || "Failed to build profile");
      setStep(4); // Back to last step
    }
  };

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
        <div className="text-red-500 bg-red-50 p-6 rounded border border-red-100 mb-4">{error}</div>
        <button onClick={() => window.location.reload()} className="text-xs font-bold uppercase tracking-widest hover:underline">Retry</button>
      </div>
    );
  }

  if (step === 0) {
    return <div className="flex-1 bg-[#F9FAFB]"></div>;
  }

  if (step === 5) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white">
        <div className="relative w-16 h-16 mb-8">
          <div className="absolute inset-0 border-4 border-gray-100 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-transparent border-t-[#266DF0] border-r-red-500 rounded-full animate-spin"></div>
        </div>
        <h2 className="text-xl font-medium tracking-tight mb-2 animate-pulse">Finding your Engineering World...</h2>
        <p className="text-gray-500 text-sm">Matching your profile with Orvix organizations.</p>
      </div>
    );
  }

  if (step === 6) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white">
        <div className="max-w-md w-full bg-[#FAFAFA] border border-gray-200 rounded-2xl p-10 text-center shadow-lg relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#266DF0] via-purple-500 to-red-500"></div>
          <div className="w-16 h-16 bg-gradient-to-tr from-[#266DF0] to-red-500 text-white rounded-full flex items-center justify-center mx-auto mb-6 text-2xl shadow-md">✨</div>
          <h2 className="text-2xl font-medium mb-2">Congratulations Engineer.</h2>
          <p className="text-gray-600 mb-8">You've joined <span className="font-bold text-black">{result?.companyName}</span>.</p>
          
          <div className="space-y-4 mb-10 text-left bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Role</div>
              <div className="font-medium">{result?.role}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Team</div>
              <div className="font-medium">{result?.teamName}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">First Sprint</div>
              <div className="font-medium text-[#266DF0]">{result?.sprintTitle}</div>
            </div>
          </div>
          
          <button 
            onClick={() => router.push("/journey/workspace")}
            className="w-full bg-black text-white py-4 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors shadow-md"
          >
            Begin Your Journey
          </button>
        </div>
      </div>
    );
  }

  // The Steps UI
  return (
    <div className="flex-1 flex flex-col items-center pt-24 px-8 bg-white min-h-screen">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-16">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Step {step} of 4</div>
          <h1 className="text-3xl font-medium tracking-tight">
            {step === 1 && "Tell us which technologies excite you."}
            {step === 2 && "What kind of engineering problems do you enjoy solving?"}
            {step === 3 && "Which industries interest you the most?"}
            {step === 4 && "What best describes your backend experience level?"}
          </h1>
        </div>

        <div className="flex flex-wrap gap-4 justify-center mb-16">
          {step === 1 && TECHNOLOGIES.map(t => (
            <button
              key={t}
              onClick={() => toggleSelection(setSelectedTechs, selectedTechs, t)}
              className={`px-6 py-3 rounded-full text-sm font-medium transition-all border ${selectedTechs.includes(t) ? 'bg-blue-50 border-[#266DF0] text-[#266DF0] shadow-sm' : 'border-transparent bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {t}
            </button>
          ))}
          {step === 2 && INTERESTS.map(i => (
            <button
              key={i}
              onClick={() => toggleSelection(setSelectedInterests, selectedInterests, i)}
              className={`px-6 py-3 rounded-full text-sm font-medium transition-all border ${selectedInterests.includes(i) ? 'bg-blue-50 border-[#266DF0] text-[#266DF0] shadow-sm' : 'border-transparent bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {i}
            </button>
          ))}
          {step === 3 && INDUSTRIES.map(i => (
            <button
              key={i}
              onClick={() => toggleSelection(setSelectedIndustries, selectedIndustries, i)}
              className={`px-6 py-3 rounded-full text-sm font-medium transition-all border ${selectedIndustries.includes(i) ? 'bg-blue-50 border-[#266DF0] text-[#266DF0] shadow-sm' : 'border-transparent bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {i}
            </button>
          ))}
          {step === 4 && EXPERIENCES.map(e => (
            <button
              key={e}
              onClick={() => setExperienceLevel(e)}
              className={`px-8 py-4 rounded-xl text-lg font-medium transition-all w-full text-center border-2 ${experienceLevel === e ? 'border-[#266DF0] bg-blue-50 text-[#266DF0]' : 'border-gray-100 hover:border-gray-300 text-gray-700'}`}
            >
              {e}
            </button>
          ))}
        </div>

        <div className="flex justify-between items-center border-t border-gray-100 pt-8">
          <button 
            onClick={() => setStep(step - 1)}
            disabled={step === 1}
            className="text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-black disabled:opacity-0 transition-colors"
          >
            ← Back
          </button>
          <button 
            onClick={() => {
              if (step === 4) submitProfile();
              else setStep(step + 1);
            }}
            disabled={
              (step === 1 && selectedTechs.length === 0) ||
              (step === 2 && selectedInterests.length === 0) ||
              (step === 3 && selectedIndustries.length === 0) ||
              (step === 4 && !experienceLevel)
            }
            className="bg-black text-white px-8 py-3 rounded-lg text-xs font-bold tracking-widest uppercase hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 transition-colors"
          >
            {step === 4 ? "Build Profile" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
