"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff, Check, X, ShieldAlert, ArrowRight, CheckCircle, RefreshCw } from "lucide-react";

const QUOTES = [
  "“A good architecture allows major decisions to be deferred.”",
  "“Make it work, make it right, make it fast.”",
  "“There are two hard things in computer science: cache invalidation, naming things, and off-by-one errors.”",
  "“Any fool can write code that a computer can understand. Good programmers write code that humans can understand.”",
  "“The most important property of a program is whether it accomplishes the intention of its user.”"
];

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

export default function AuthPage() {
  const router = useRouter();
  
  // Auth mode
  const [isLogin, setIsLogin] = useState(true);
  
  // Form fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // UI states
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGitHubLoading, setIsGitHubLoading] = useState(false);
  
  // Unverified email banner state
  const [showUnverifiedBanner, setShowUnverifiedBanner] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [resendStatus, setResendStatus] = useState<"idle" | "sending" | "sent">("idle");
  
  // Forgot password modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStatus, setForgotStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [forgotError, setForgotError] = useState("");

  // Quotes rotation
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setQuoteIndex((prev) => (prev + 1) % QUOTES.length);
        setFade(true);
      }, 500);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  // Password strength checks
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  
  const score = [hasMinLength, hasUpper, hasLower, hasNumber].filter(Boolean).length;
  
  const getStrengthColor = () => {
    if (score <= 1) return "bg-red-500";
    if (score <= 3) return "bg-amber-500";
    return "bg-emerald-500";
  };
  
  const getStrengthLabel = () => {
    if (password.length === 0) return "";
    if (score <= 1) return "Weak";
    if (score <= 3) return "Moderate";
    return "Strong";
  };

  const handleGitHubAuth = async () => {
    setIsGitHubLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/github/login-url`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to initiate GitHub login.");
      window.location.href = data.authorizeUrl;
    } catch (err: any) {
      setError(err.message || "Failed to start GitHub login.");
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
        } catch (e) {
          console.error("Failed to record milestone", e);
        }

        router.push(`/verify-email-sent?email=${encodeURIComponent(email)}`);
        return;
      }

      if (data.emailVerified === false) {
        setUnverifiedEmail(email);
        setShowUnverifiedBanner(true);
      } else {
        router.push("/onboarding");
      }
    } catch (err: any) {
      setError(err.message);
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
    } catch (e) {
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
    } catch (err: any) {
      setForgotError(err.message);
      setForgotStatus("idle");
    }
  };

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col md:flex-row">
      
      {/* Left Split: Quote & Aesthetic Vector */}
      <div className="flex-1 bg-[#090D16] text-white flex flex-col p-10 md:p-16 relative overflow-hidden min-h-[420px] justify-between">
        <div className="relative z-20">
          <Link href="/" className="font-bold text-xl tracking-tight text-white flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#266DF0]"></span>
            // Orvix
          </Link>
        </div>

        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-transparent to-purple-900/10 pointer-events-none" />
        <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-20 my-auto py-12">
          <span className="text-xs uppercase tracking-widest font-mono text-blue-400 mb-4 block">
            Engineering Excellence
          </span>
          <div className="h-28 relative">
            <p className={`text-xl md:text-2xl font-light leading-relaxed transition-opacity duration-500 ease-in-out ${fade ? 'opacity-100' : 'opacity-0'}`}>
              {QUOTES[quoteIndex]}
            </p>
          </div>
        </div>

        <div className="absolute inset-0 flex items-center justify-center p-12 z-10 pointer-events-none opacity-20">
          <Image 
            src="/hero-graphic.png" 
            alt="Engineering vector art" 
            width={700} 
            height={700}
            className="w-full max-w-lg object-contain filter invert"
            priority
          />
        </div>

        <div className="relative z-20 text-xs text-gray-500 font-mono">
          System Status: Operational • v1.2.0
        </div>
      </div>

      {/* Right Split: Auth Form */}
      <div className="flex-1 flex flex-col justify-center p-8 md:p-20 bg-white relative z-20 border-l border-gray-100 shadow-[-10px_0_30px_rgba(0,0,0,0.02)] overflow-y-auto">
        <div className="max-w-md w-full mx-auto">
          
          {/* Tab Selection */}
          <div className="flex items-center space-x-8 mb-8 border-b border-gray-100 pb-4">
            <button 
              onClick={() => { setIsLogin(true); setError(""); setShowUnverifiedBanner(false); }}
              className={`text-xs font-bold tracking-widest uppercase pb-2 transition-colors relative ${isLogin ? 'text-[#266DF0]' : 'text-gray-400 hover:text-black'}`}
            >
              Log In
              {isLogin && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#266DF0] rounded-full" />}
            </button>
            <button 
              onClick={() => { setIsLogin(false); setError(""); setShowUnverifiedBanner(false); }}
              className={`text-xs font-bold tracking-widest uppercase pb-2 transition-colors relative ${!isLogin ? 'text-[#266DF0]' : 'text-gray-400 hover:text-black'}`}
            >
              Sign Up
              {!isLogin && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#266DF0] rounded-full" />}
            </button>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight mb-2">
              {isLogin ? "Welcome back" : "Create Account"}
            </h1>
            <p className="text-gray-500 text-sm">
              {isLogin ? "Enter your credentials to access your workspace." : "Join Orvix to master software engineering."}
            </p>
          </div>

          {/* Continue with GitHub Social Auth Button */}
          <div className="mb-6">
            <button
              type="button"
              onClick={handleGitHubAuth}
              disabled={isGitHubLoading}
              className="w-full h-11 bg-[#24292F] hover:bg-[#1b1f23] text-white text-xs font-bold tracking-wider uppercase rounded-md shadow-sm flex items-center justify-center gap-3 transition-colors"
            >
              {isGitHubLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <GitHubIcon className="w-4 h-4" />
              )}
              <span>Continue with GitHub</span>
            </button>

            <div className="relative my-6 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <span className="relative px-4 bg-white text-xs text-gray-400 uppercase tracking-widest font-mono">
                or with email
              </span>
            </div>
          </div>

          {/* Unverified Email Soft Gate Banner */}
          {showUnverifiedBanner && (
            <div className="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Verify your email address</p>
                  <p className="text-amber-700 text-xs mt-1">
                    We sent a confirmation link to <span className="font-mono font-medium">{unverifiedEmail}</span>. Please verify to unlock all features.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-amber-200/60">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendStatus !== "idle"}
                  className="text-xs font-semibold text-amber-800 hover:underline flex items-center gap-1"
                >
                  {resendStatus === "sending" ? "Sending..." : resendStatus === "sent" ? "Email Resent!" : "Resend Verification Email"}
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/onboarding")}
                  className="text-xs font-bold text-[#266DF0] hover:underline flex items-center gap-1"
                >
                  Continue Anyway <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Main Auth Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-700 font-medium text-sm flex items-start gap-2">
                <X className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!isLogin && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="firstName" className="block text-xs font-bold uppercase tracking-widest text-gray-600">First Name</label>
                  <input 
                    id="firstName" 
                    type="text" 
                    placeholder="Jane"
                    className="w-full h-11 px-3.5 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white text-sm transition-colors rounded-md"
                    value={firstName} 
                    onChange={(e) => setFirstName(e.target.value)} 
                    required={!isLogin}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="lastName" className="block text-xs font-bold uppercase tracking-widest text-gray-600">Last Name</label>
                  <input 
                    id="lastName" 
                    type="text" 
                    placeholder="Doe"
                    className="w-full h-11 px-3.5 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white text-sm transition-colors rounded-md"
                    value={lastName} 
                    onChange={(e) => setLastName(e.target.value)} 
                    required={!isLogin}
                  />
                </div>
              </div>
            )}
            
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-widest text-gray-600">Email Address</label>
              <input 
                id="email" 
                type="email" 
                placeholder="name@company.com"
                className="w-full h-11 px-3.5 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white text-sm transition-colors rounded-md"
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                required 
              />
            </div>
            
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-xs font-bold uppercase tracking-widest text-gray-600">Password</label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => { setForgotEmail(email); setShowForgotModal(true); }}
                    className="text-xs text-[#266DF0] hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input 
                  id="password" 
                  type={showPassword ? "text" : "password"} 
                  placeholder="••••••••"
                  className="w-full h-11 pl-3.5 pr-10 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white text-sm transition-colors rounded-md"
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  required 
                  minLength={8} 
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors p-1"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!isLogin && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-widest text-gray-600">Confirm Password</label>
                  <div className="relative">
                    <input 
                      id="confirmPassword" 
                      type={showConfirmPassword ? "text" : "password"} 
                      placeholder="••••••••"
                      className="w-full h-11 pl-3.5 pr-10 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white text-sm transition-colors rounded-md"
                      value={confirmPassword} 
                      onChange={(e) => setConfirmPassword(e.target.value)} 
                      required={!isLogin}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors p-1"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {password.length > 0 && (
                  <div className="p-3 bg-gray-50 border border-gray-100 rounded-md space-y-2 text-xs">
                    <div className="flex items-center justify-between font-medium text-gray-600">
                      <span>Password Strength</span>
                      <span className="font-bold text-gray-800">{getStrengthLabel()}</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${getStrengthColor()}`}
                        style={{ width: `${(score / 4) * 100}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] text-gray-500">
                      <div className={`flex items-center gap-1 ${hasMinLength ? "text-emerald-600 font-medium" : ""}`}>
                        {hasMinLength ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-gray-300" />} 8+ characters
                      </div>
                      <div className={`flex items-center gap-1 ${hasUpper ? "text-emerald-600 font-medium" : ""}`}>
                        {hasUpper ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-gray-300" />} Uppercase letter
                      </div>
                      <div className={`flex items-center gap-1 ${hasLower ? "text-emerald-600 font-medium" : ""}`}>
                        {hasLower ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-gray-300" />} Lowercase letter
                      </div>
                      <div className={`flex items-center gap-1 ${hasNumber ? "text-emerald-600 font-medium" : ""}`}>
                        {hasNumber ? <Check className="w-3 h-3" /> : <X className="w-3 h-3 text-gray-300" />} Number
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="pt-2">
              <button 
                type="submit" 
                className="w-full h-11 bg-[#266DF0] text-white text-xs font-bold tracking-widest uppercase hover:bg-blue-600 transition-colors rounded-md shadow-md shadow-blue-500/20 flex items-center justify-center gap-2"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>{isLogin ? "LOG IN WITH EMAIL" : "CREATE ACCOUNT WITH EMAIL"}</span>
                )}
              </button>
            </div>
          </form>
          
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-semibold text-lg">Reset Password</h3>
              <button onClick={() => setShowForgotModal(false)} className="text-gray-400 hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            {forgotStatus === "sent" ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <h4 className="font-semibold text-gray-900">Check your email</h4>
                <p className="text-sm text-gray-500 max-w-xs mx-auto">
                  If an account exists for <span className="font-medium text-gray-800">{forgotEmail}</span>, a password reset link has been dispatched.
                </p>
                <button
                  onClick={() => setShowForgotModal(false)}
                  className="w-full h-10 bg-gray-900 text-white rounded-md text-sm font-medium mt-4 hover:bg-black"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-sm text-gray-600">
                  Enter your account email address and we'll send you a link to reset your password.
                </p>
                {forgotError && (
                  <div className="p-3 rounded-md bg-red-50 text-red-600 text-xs font-medium">
                    {forgotError}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label htmlFor="forgotEmail" className="block text-xs font-bold uppercase tracking-widest text-gray-600">Email Address</label>
                  <input
                    id="forgotEmail"
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] text-sm rounded-md"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="flex-1 h-10 border border-gray-200 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotStatus === "sending"}
                    className="flex-1 h-10 bg-[#266DF0] text-white text-sm font-medium rounded-md hover:bg-blue-600"
                  >
                    {forgotStatus === "sending" ? "Sending..." : "Send Reset Link"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
