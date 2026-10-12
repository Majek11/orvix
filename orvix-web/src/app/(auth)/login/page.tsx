"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff, Info, MailCheck, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { API_BASE_URL } from "@/lib/api";
import { cn } from "@/lib/utils";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function PasswordRule({ met, label }: { met: boolean; label: string }) {
  return (
    <li className={cn("type-small flex items-center gap-1.5", met ? "text-success-foreground" : "text-muted-foreground")}>
      <Check className={cn("size-3.5", met ? "opacity-100" : "opacity-30")} />
      {label}
    </li>
  );
}

/** Graphite panel beside the form: what Orvix is, with a small honest product preview. */
function BrandPanel() {
  return (
    <aside className="dark relative hidden overflow-hidden bg-background text-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_100%_at_30%_0%,rgba(38,109,240,0.16),transparent_70%)]"
      />
      <div className="relative flex flex-col gap-4">
        <h2 className="type-h1 max-w-[16ch]">Engineering is more than writing code</h2>
        <p className="type-lead max-w-[42ch] text-muted-foreground">
          Practise the decisions backend engineers make: work through realistic challenges, submit your solution and get
          reviewed on how you think.
        </p>
      </div>

      <div className="relative flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-lg" aria-hidden="true">
        <span className="type-small text-muted-foreground">Review · Cascading failure postmortem</span>
        {[
          { label: "Root cause", verdict: "Satisfied" },
          { label: "Timeline", verdict: "Satisfied" },
          { label: "Action items", verdict: "Needs work" },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-lg border bg-popover px-3 py-2">
            <span className="type-small">{row.label}</span>
            <Badge variant={row.verdict === "Satisfied" ? "success" : "alert"}>{row.verdict}</Badge>
          </div>
        ))}
      </div>

      <p className="type-small relative text-muted-foreground">© 2026 Orvix</p>
    </aside>
  );
}

function ExpiredSessionNotice() {
  if (useSearchParams().get("expired") !== "true") return null;
  return (
    <Alert>
      <Info />
      <AlertDescription>Your session expired. Log in again to pick up where you left off.</AlertDescription>
    </Alert>
  );
}

export default function AuthPage() {
  const router = useRouter();
  const pathname = usePathname();

  // /signup opens on the sign-up form; /login on the log-in form.
  const [isLogin, setIsLogin] = useState(pathname !== "/signup");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGitHubLoading, setIsGitHubLoading] = useState(false);

  const [showUnverifiedBanner, setShowUnverifiedBanner] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [resendStatus, setResendStatus] = useState<"idle" | "sending" | "sent">("idle");

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStatus, setForgotStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [forgotError, setForgotError] = useState("");

  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const score = [hasMinLength, hasUpper, hasLower, hasNumber].filter(Boolean).length;

  /** Return to the page that sent the user here (same-site paths only), else onboarding.
   * Read at call time so the page itself can render on the server without search params. */
  const afterLoginPath = () => {
    const from = new URLSearchParams(window.location.search).get("from");
    return from && from.startsWith("/") && !from.startsWith("//") ? from : "/onboarding";
  };

  const switchMode = (login: boolean) => {
    setIsLogin(login);
    setError("");
    setShowUnverifiedBanner(false);
    window.history.replaceState(null, "", login ? "/login" : "/signup");
  };

  const handleGitHubAuth = async () => {
    setIsGitHubLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/github/login-url`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to initiate GitHub login.");
      window.location.href = data.authorizeUrl;
    } catch (err) {
      setError((err instanceof Error && err.message) || "Failed to start GitHub login.");
      setIsGitHubLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isLogin) {
      if (!firstName.trim() || !lastName.trim()) {
        setError("Please provide your first and last name.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      if (score < 4) {
        setError("Please meet all password requirements before continuing.");
        return;
      }
    }

    setIsLoading(true);
    const endpoint = isLogin ? "/auth/login" : "/auth/signup";
    const payload = isLogin 
      ? { email, password }
      : { email, password, firstName: firstName.trim(), lastName: lastName.trim() };

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || `${isLogin ? 'Login' : 'Signup'} failed`);
      }

      // Store tokens. SameSite=Strict blocks cross-site sends; Secure is added on HTTPS so the
      // tokens are never transmitted over plain HTTP in production.
      const cookieSuffix = `path=/; SameSite=Strict${location.protocol === "https:" ? "; Secure" : ""}`;
      document.cookie = `orvix_token=${data.token}; ${cookieSuffix}; max-age=86400`;
      document.cookie = `orvix_refresh_token=${data.refreshToken}; ${cookieSuffix}; max-age=604800`;
      
      // Store user metadata
      if (data.firstName) localStorage.setItem("orvix_user_name", `${data.firstName} ${data.lastName}`);
      
      if (!isLogin) {
        try {
          await fetch(`${API_BASE_URL}/journey/milestone`, {
            method: "POST",
            headers: { 
              "Content-Type": "application/json",
              "Authorization": `Bearer ${data.token}`
            },
            body: JSON.stringify({ milestone: "signup_completed" }),
          });
        } catch (err) {
          console.error("Failed to record milestone", err);
        }

        router.push(`/verify-email-sent?email=${encodeURIComponent(email)}`);
        return;
      }

      if (data.emailVerified === false) {
        setUnverifiedEmail(email);
        setShowUnverifiedBanner(true);
      } else {
        router.push(afterLoginPath());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResendStatus("sending");
    try {
      // Resend the verification email via the authenticated endpoint. A login attempt with an
      // unverified account still issues a token, which is stored in the orvix_token cookie.
      const token = document.cookie.match(/(?:^|;)\s*orvix_token\s*=\s*([^;]+)/)?.[1];
      await fetch(`${API_BASE_URL}/auth/resend-verification`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      setResendStatus("sent");
    } catch {
      setResendStatus("idle");
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotStatus("sending");

    try {
      const res = await fetch(`${API_BASE_URL}/auth/password-reset/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send reset link.");
      setForgotStatus("sent");
    } catch (err) {
      setForgotError(err instanceof Error ? err.message : "Failed to send reset link.");
      setForgotStatus("idle");
    }
  };

  return (
    <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[1fr_minmax(0,560px)]">
      <main id="main" className="flex flex-col px-4 py-8 sm:px-8">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          <span className="text-primary">{"//"}</span> Orvix
        </Link>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-12">
          <div className="flex flex-col gap-2">
            <h1 className="type-h2">{isLogin ? "Welcome back" : "Create your account"}</h1>
            <p className="type-body text-muted-foreground">
              {isLogin ? "Log in to continue your engineering journey." : "Start practising the decisions backend engineers make."}
            </p>
          </div>

          {isLogin && (
            <Suspense fallback={null}>
              <ExpiredSessionNotice />
            </Suspense>
          )}

          {showUnverifiedBanner && (
            <Alert>
              <ShieldAlert />
              <AlertTitle>Verify your email address</AlertTitle>
              <AlertDescription className="flex flex-col gap-3">
                <span>
                  We sent a confirmation link to <span className="font-medium text-foreground">{unverifiedEmail}</span>.
                </span>
                <span className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={handleResendVerification} disabled={resendStatus !== "idle"}>
                    {resendStatus === "sending" && <Spinner data-icon="inline-start" />}
                    {resendStatus === "sent" ? "Email sent" : resendStatus === "sending" ? "Sending" : "Resend email"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => router.push(afterLoginPath())}>
                    Continue for now
                  </Button>
                </span>
              </AlertDescription>
            </Alert>
          )}

          <Button variant="outline" size="lg" onClick={handleGitHubAuth} disabled={isGitHubLoading}>
            {isGitHubLoading ? <Spinner data-icon="inline-start" /> : <GitHubIcon className="size-4" />}
            Continue with GitHub
          </Button>

          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="type-small text-muted-foreground">or with email</span>
            <Separator className="flex-1" />
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <FieldGroup>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {!isLogin && (
                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="firstName">First name</FieldLabel>
                    <Input id="firstName" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="lastName">Last name</FieldLabel>
                    <Input id="lastName" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </Field>
                </div>
              )}

              <Field>
                <FieldLabel htmlFor="email">Email address</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>

              <Field>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  {isLogin && (
                    <button
                      type="button"
                      className="type-small text-link hover:underline"
                      onClick={() => {
                        setForgotEmail(email);
                        setForgotStatus("idle");
                        setForgotError("");
                        setShowForgotModal(true);
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
                {!isLogin && password.length > 0 && (
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1" aria-label="Password requirements">
                    <PasswordRule met={hasMinLength} label="8 or more characters" />
                    <PasswordRule met={hasUpper} label="An uppercase letter" />
                    <PasswordRule met={hasLower} label="A lowercase letter" />
                    <PasswordRule met={hasNumber} label="A number" />
                  </ul>
                )}
              </Field>

              {!isLogin && (
                <Field data-invalid={confirmPassword.length > 0 && confirmPassword !== password ? true : undefined}>
                  <FieldLabel htmlFor="confirmPassword">Confirm password</FieldLabel>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      aria-invalid={confirmPassword.length > 0 && confirmPassword !== password}
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      {showConfirmPassword ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                </Field>
              )}

              <Button type="submit" size="lg" disabled={isLoading}>
                {isLoading && <Spinner data-icon="inline-start" />}
                {isLogin ? "Log in" : "Create account"}
              </Button>
              {!isLogin && (
                <p className="type-small text-center text-muted-foreground">
                  By creating an account, you agree to our{" "}
                  <Link href="/terms" className="text-link underline underline-offset-4">Terms</Link> and{" "}
                  <Link href="/privacy" className="text-link underline underline-offset-4">Privacy Policy</Link>.
                </p>
              )}
            </FieldGroup>
          </form>

          <p className="type-small text-center text-muted-foreground">
            {isLogin ? "New to Orvix? " : "Already have an account? "}
            <button type="button" className="text-link hover:underline" onClick={() => switchMode(!isLogin)}>
              {isLogin ? "Create an account" : "Log in"}
            </button>
          </p>
        </div>
      </main>

      <BrandPanel />

      <Dialog open={showForgotModal} onOpenChange={setShowForgotModal}>
        <DialogContent>
          {forgotStatus === "sent" ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <MailCheck className="size-5 text-success" />
                  Check your email
                </DialogTitle>
                <DialogDescription>
                  If an account exists for <span className="font-medium text-foreground">{forgotEmail}</span>, we&apos;ve
                  sent a link to reset your password. It expires in an hour.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button onClick={() => setShowForgotModal(false)}>Done</Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={handleForgotSubmit} className="flex flex-col gap-4">
              <DialogHeader>
                <DialogTitle>Reset your password</DialogTitle>
                <DialogDescription>Enter your account email and we&apos;ll send you a reset link.</DialogDescription>
              </DialogHeader>
              {forgotError && (
                <Alert variant="destructive">
                  <AlertDescription>{forgotError}</AlertDescription>
                </Alert>
              )}
              <Field>
                <FieldLabel htmlFor="forgotEmail">Email address</FieldLabel>
                <Input
                  id="forgotEmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowForgotModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={forgotStatus === "sending"}>
                  {forgotStatus === "sending" && <Spinner data-icon="inline-start" />}
                  Send reset link
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

