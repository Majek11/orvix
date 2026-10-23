"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { API_BASE_URL, fetchWithAuth } from "@/lib/api";
import { consumeGitHubOAuthState } from "@/lib/githubOAuthState";
import Link from "next/link";
import { Loader2, XCircle } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function GitHubCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const [error, setError] = useState("");
  const missingParams = !code || !state;

  // "connect_" states complete linking GitHub to the signed-in account; "login_" states sign in.
  const isConnect = state?.startsWith("connect_") ?? false;

  useEffect(() => {
    if (!code || !state) return;

    const processGitHubLogin = async () => {
      try {
        if (!consumeGitHubOAuthState(state)) {
          throw new Error("This GitHub request wasn't started in this browser tab. Please start again.");
        }
        if (state.startsWith("connect_")) {
          await fetchWithAuth("/github/connect/callback", {
            method: "POST",
            body: JSON.stringify({ code, state }),
          });
          router.push("/journey?github=connected");
          return;
        }
        const res = await fetch(`${API_BASE_URL}/github/login/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ code, state }),
        });

        const data = await res.json();
        if (res.status === 403 && data.code === "EMAIL_NOT_VERIFIED") {
          router.push("/verify-email-sent");
          return;
        }
        if (!res.ok) {
          throw new Error(data.message || "GitHub authentication failed.");
        }

        // The same-origin proxy stored the session in HttpOnly cookies; no token reaches this page.
        if (data.firstName) {
          localStorage.setItem("orvix_user_name", `${data.firstName} ${data.lastName}`);
        }

        // The app layout routes engineers who haven't onboarded yet to /onboarding.
        router.push("/today");
      } catch (err) {
        setError((err instanceof Error && err.message) || "Failed to complete GitHub sign in.");
      }
    };

    processGitHubLogin();
  }, [code, state, router]);

  const failure = missingParams ? "GitHub didn't return the details needed to sign you in. Please try again." : error;

  if (failure) {
    return (
      <AuthStatusCard panel="github" icon={XCircle} tone="danger" title={isConnect ? "GitHub connection didn't complete" : "GitHub sign-in didn't complete"} description={failure}>
        <Link href={isConnect ? "/journey" : "/login"} className={cn(buttonVariants({ size: "lg" }))}>
          {isConnect ? "Back to your work" : "Back to log in"}
        </Link>
      </AuthStatusCard>
    );
  }

  return <AuthStatusCard panel="github" icon={Loader2} spin title={isConnect ? "Connecting your GitHub account" : "Signing you in with GitHub"} description="This only takes a moment." />;
}

export default function GitHubCallbackPage() {
  return (
    <Suspense fallback={null}>
      <GitHubCallbackContent />
    </Suspense>
  );
}
