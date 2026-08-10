"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
    try {
      const match = document.cookie.match(new RegExp('(^|;)\\s*orvix_refresh_token\\s*=\\s*([^;]+)'));
      const refreshToken = match ? match.pop() : '';
      
      if (refreshToken) {
        await fetchWithAuth('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken })
        });
      }
    } catch (e) {
      console.error("Logout failed:", e);
    } finally {
      document.cookie = "orvix_token=; path=/; max-age=0";
      document.cookie = "orvix_refresh_token=; path=/; max-age=0";
      router.push("/");
    }
  };

  // Focus Mode: Hide navigation if we are actively in an experience
  const isFocusMode = pathname?.includes('/experiences/active');

  if (isFocusMode) {
    return (
      <div className="min-h-screen bg-white text-black font-sans flex flex-col">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-black font-sans flex flex-col">
      {/* Top Navigation */}
      <header className="flex flex-col md:flex-row md:items-center justify-between px-4 md:px-8 py-4 md:py-5 border-b border-gray-200 bg-white sticky top-0 z-50 gap-4 md:gap-0">
        <div className="flex items-center justify-between w-full md:w-auto">
          <div className="font-bold text-xl tracking-tight flex items-center space-x-4">
            <Link href="/">// Orvix</Link>
            <span className="text-gray-200 font-light leading-none">|</span>
            <span className="text-xs font-semibold tracking-widest uppercase text-gray-500">Dashboard</span>
          </div>
          <div className="md:hidden">
            <button onClick={handleLogout} className="text-[10px] font-bold tracking-widest uppercase text-gray-400 hover:text-red-500 transition-colors">
              LOG OUT
            </button>
          </div>
        </div>
        <nav className="flex items-center space-x-6 md:space-x-10 text-[10px] md:text-[11px] font-bold tracking-widest uppercase text-gray-400">
          <Link 
            href="/journey/simulation" 
            className={`transition-colors ${pathname === '/journey/simulation' ? 'text-black' : 'hover:text-black'}`}
          >
            Journey
          </Link>
          <Link 
            href="/timeline" 
            className={`transition-colors ${pathname === '/timeline' ? 'text-black' : 'hover:text-black'}`}
          >
            Timeline
          </Link>
        </nav>
        <div className="hidden md:block">
          <button onClick={handleLogout} className="text-xs font-bold tracking-widest uppercase text-gray-400 hover:text-red-500 transition-colors">
            LOG OUT
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col w-full">
        {children}
      </main>
    </div>
  );
}
