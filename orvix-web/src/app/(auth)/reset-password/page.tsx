"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api";
import { CheckCircle2, XCircle, KeyRound } from "lucide-react";

function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (password !== confirm) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setStatus("submitting");
    try {
      const res = await fetch(`${API_BASE_URL}/auth/password-reset/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Reset link is invalid or has expired.");
      }
      setStatus("success");
    } catch (err) {
      setStatus("idle");
      setErrorMsg(err instanceof Error ? err.message : "Reset link is invalid or has expired.");
    }
  };

  if (!token) {
    return (
      <div className="space-y-6 py-4">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
          <XCircle className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">Invalid Reset Link</h1>
          <p className="text-sm text-gray-500 max-w-xs mx-auto">
            This link is missing its reset token. Request a new one from the login page.
          </p>
        </div>
        <Link
          href="/login"
          className="w-full h-11 bg-gray-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-black transition-colors"
        >
          <span>Back to Login</span>
        </Link>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="space-y-6 py-4">
        <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">Password Updated</h1>
          <p className="text-sm text-gray-500 max-w-xs mx-auto">
            Your password has been reset and other sessions were signed out. Log in with your new password.
          </p>
        </div>
        <Link
          href="/login"
          className="w-full h-11 bg-[#266DF0] text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-blue-600 transition-colors shadow-md shadow-blue-500/20"
        >
          <span>Go to Login</span>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 py-4 text-left">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 bg-blue-50 text-[#266DF0] rounded-2xl flex items-center justify-center mx-auto">
          <KeyRound className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">Choose a New Password</h1>
          <p className="text-sm text-gray-500 max-w-xs mx-auto">
            At least 8 characters, with an uppercase letter, a lowercase letter and a number.
          </p>
        </div>
      </div>

      {errorMsg && (
        <p className="text-sm text-red-600 font-medium text-center">{errorMsg}</p>
      )}

      <div className="space-y-2">
        <label htmlFor="newPassword" className="block text-xs font-bold uppercase tracking-widest text-gray-600">New Password</label>
        <input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full h-11 px-4 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#266DF0]"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="confirmPassword" className="block text-xs font-bold uppercase tracking-widest text-gray-600">Confirm Password</label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full h-11 px-4 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#266DF0]"
        />
      </div>

      <button
        type="submit"
        disabled={status === "submitting"}
        className="w-full h-11 bg-[#266DF0] text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-blue-600 transition-colors shadow-md shadow-blue-500/20 disabled:opacity-60"
      >
        {status === "submitting" ? "Updating..." : "Reset Password"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-100 shadow-xl p-8 text-center space-y-6">
        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
