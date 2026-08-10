"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import Link from "next/link";
import Image from "next/image";

const QUOTES = [
  "“A good architecture allows major decisions to be deferred.”",
  "“Make it work, make it right, make it fast.”",
  "“There are two hard things in computer science: cache invalidation, naming things, and off-by-one errors.”",
  "“Any fool can write code that a computer can understand. Good programmers write code that humans can understand.”",
  "“The most important property of a program is whether it accomplishes the intention of its user.”"
];

export default function AuthPage() {
  const router = useRouter();
  
  // State for toggling auth mode
  const [isLogin, setIsLogin] = useState(true);
  
  // State for form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  // State for quotes
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false); // Trigger fade out
      setTimeout(() => {
        setQuoteIndex((prev) => (prev + 1) % QUOTES.length);
        setFade(true); // Trigger fade in
      }, 500); // Wait for fade out to complete (500ms)
    }, 8000); // 8 seconds per quote
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const endpoint = isLogin ? "/auth/login" : "/auth/signup";

    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || `${isLogin ? 'Login' : 'Signup'} failed`);
      }

      document.cookie = `orvix_token=${data.token}; path=/; max-age=86400`;
      document.cookie = `orvix_refresh_token=${data.refreshToken}; path=/; max-age=604800`;
      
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
      }
      
      router.push("/onboarding");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col md:flex-row">
      
      {/* Left Split: Vector & Quote */}
      <div className="flex-1 bg-[#FAFAFA] flex flex-col p-12 md:p-16 relative overflow-hidden min-h-[400px]">
        <Link href="/" className="font-bold text-xl tracking-tight relative z-20">
          // Orvix
        </Link>
        
        {/* Animated Quote */}
        <div className="mt-16 md:mt-24 h-32 relative z-20">
          <p className={`text-xl font-medium tracking-tight leading-relaxed max-w-md transition-opacity duration-500 ease-in-out ${fade ? 'opacity-100' : 'opacity-0'}`}>
            {QUOTES[quoteIndex]}
          </p>
        </div>

        {/* Vector Image */}
        <div className="absolute inset-0 flex items-center justify-center p-12 md:p-0 z-10 pointer-events-none mt-20">
          <Image 
            src="/hero-graphic.png" 
            alt="Engineering vector art" 
            width={800} 
            height={800}
            className="w-full max-w-lg object-contain opacity-30"
            priority
          />
        </div>
      </div>

      {/* Right Split: Auth Form */}
      <div className="flex-1 flex flex-col justify-center p-12 md:p-24 bg-white relative z-20 border-l border-gray-100 shadow-[-10px_0_30px_rgba(0,0,0,0.02)]">
        <div className="max-w-sm w-full mx-auto">
          
          <div className="flex items-center space-x-8 mb-16 border-b border-gray-200 pb-4">
            <button 
              onClick={() => { setIsLogin(true); setError(""); }}
              className={`text-xs font-bold tracking-widest uppercase transition-colors ${isLogin ? 'text-[#266DF0]' : 'text-gray-400 hover:text-black'}`}
            >
              Log In
            </button>
            <button 
              onClick={() => { setIsLogin(false); setError(""); }}
              className={`text-xs font-bold tracking-widest uppercase transition-colors ${!isLogin ? 'text-[#266DF0]' : 'text-gray-400 hover:text-black'}`}
            >
              Sign Up
            </button>
          </div>

          <div className="mb-12">
            <h1 className="text-3xl font-medium tracking-tight mb-2">
              {isLogin ? "Welcome back" : "Create Account"}
            </h1>
            <p className="text-gray-500 text-sm">
              {isLogin ? "Continue your engineering journey." : "Your journey starts here."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-4 rounded-md bg-red-50 text-red-600 font-medium text-sm">
                {error}
              </div>
            )}
            
            <div className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="email" className="block text-xs font-bold uppercase tracking-widest text-gray-500">Email Address</label>
                <input 
                  id="email" 
                  type="email" 
                  className="w-full h-12 px-4 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white transition-colors rounded-sm"
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  required 
                />
              </div>
              
              <div className="space-y-2">
                <label htmlFor="password" className="block text-xs font-bold uppercase tracking-widest text-gray-500">Password</label>
                <input 
                  id="password" 
                  type="password" 
                  className="w-full h-12 px-4 bg-[#FAFAFA] border border-gray-200 focus:outline-none focus:border-[#266DF0] focus:bg-white transition-colors rounded-sm"
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  required 
                  minLength={8} 
                />
              </div>
            </div>

            <div className="pt-6">
              <button 
                type="submit" 
                className="w-full h-12 bg-[#266DF0] text-white text-sm font-bold tracking-widest uppercase hover:bg-blue-700 transition-colors rounded-sm shadow-[0_4px_14px_0_rgb(38,109,240,0.39)] hover:shadow-[0_6px_20px_rgba(38,109,240,0.23)]"
                disabled={isLoading}
              >
                {isLoading ? "PROCESSING..." : (isLogin ? "LOG IN" : "CONTINUE")}
              </button>
            </div>
          </form>
          
        </div>
      </div>
    </div>
  );
}
