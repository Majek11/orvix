"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => {
    document.cookie = "orvix_token=; path=/; max-age=0";
    router.push("/");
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
      <header className="flex items-center justify-between px-8 py-5 border-b border-gray-200 bg-white sticky top-0 z-50">
        <div className="font-bold text-xl tracking-tight flex items-center space-x-4">
          <Link href="/">// Orvix</Link>
          <span className="text-gray-200 font-light leading-none">|</span>
          <span className="text-xs font-semibold tracking-widest uppercase text-gray-500">Dashboard</span>
        </div>
        <nav className="hidden md:flex items-center space-x-10 text-[11px] font-bold tracking-widest uppercase text-gray-400">
          <Link 
            href="/journey/simulation" 
            className={`transition-colors ${pathname === '/journey/simulation' ? 'text-black' : 'hover:text-black'}`}
          >
            Journey
          </Link>
          <Link 
            href="/experiences" 
            className={`transition-colors ${pathname === '/experiences' ? 'text-black' : 'hover:text-black'}`}
          >
            Experiences
          </Link>
          <Link 
            href="/reviews" 
            className={`transition-colors ${pathname === '/reviews' ? 'text-black' : 'hover:text-black'}`}
          >
            Reviews
          </Link>
          <Link 
            href="/timeline" 
            className={`transition-colors ${pathname === '/timeline' ? 'text-black' : 'hover:text-black'}`}
          >
            Timeline
          </Link>
        </nav>
        <div>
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
