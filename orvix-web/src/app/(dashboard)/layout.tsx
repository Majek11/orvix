"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { useTheme } from "next-themes";
import { Sidebar } from "@/components/navigation/Sidebar";
import { CommandBar } from "@/components/navigation/CommandBar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isCommandBarOpen, setIsCommandBarOpen] = useState(false);
  // Theme is now owned by next-themes (SSR-safe, no flash, respects system preference), replacing
  // the previous hand-rolled localStorage/classList toggle that competed with it.
  const { resolvedTheme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = useState(false);
  useEffect(() => setThemeMounted(true), []);

  useEffect(() => {
    // Keyboard shortcut listeners (Cmd+K, Cmd+B)
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsCommandBarOpen(prev => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "b") {
        e.preventDefault();
        setIsSidebarCollapsed(prev => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const handleLogout = async () => {
    try {
      const match = document.cookie.match(new RegExp("(^|;)\\s*orvix_refresh_token\\s*=\\s*([^;]+)"));
      const refreshToken = match ? match.pop() : "";

      if (refreshToken) {
        await fetchWithAuth("/auth/logout", {
          method: "POST",
          body: JSON.stringify({ refreshToken }),
        });
      }
    } catch (e) {
      console.error("Logout failed:", e);
    } finally {
      document.cookie = "orvix_token=; path=/; max-age=0";
      document.cookie = "orvix_refresh_token=; path=/; max-age=0";
      try {
        localStorage.removeItem("orvix_user_name");
      } catch {
        // Storage unavailable; nothing to clear.
      }
      router.push("/");
    }
  };

  // Focus Mode: Hide navigation if actively in an experience
  const isFocusMode = pathname?.includes("/experiences/active");

  if (isFocusMode) {
    return (
      <div className="min-h-screen bg-white dark:bg-gray-950 text-black dark:text-white font-sans flex flex-col">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-gray-950 text-black dark:text-white font-sans flex">
      {/* Persistent Collapsible Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onOpenCommandBar={() => setIsCommandBarOpen(true)}
      />

      {/* Main Content & Top Header Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header */}
        <header className="h-16 px-6 border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between">
          <div className="flex items-center space-x-3 text-xs text-gray-500 font-mono">
            <span className="font-bold text-gray-900 dark:text-white">Orvix Simulation Platform</span>
            <span>/</span>
            <span className="capitalize">{pathname?.split("/")[1] || "Dashboard"}</span>
          </div>

          <div className="flex items-center space-x-4">
            {/* Quick Command Trigger */}
            <button
              onClick={() => setIsCommandBarOpen(true)}
              className="text-xs font-semibold px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-300 transition-colors flex items-center space-x-2"
            >
              <span>⌘K Navigation</span>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              onClick={toggleTheme}
              suppressHydrationWarning
              className="p-2 text-xs font-bold text-gray-500 hover:text-black dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title="Toggle Light / Dark Theme"
              aria-label="Toggle light or dark theme"
            >
              {!themeMounted ? "🌓 Theme" : resolvedTheme === "dark" ? "☀️ Light" : "🌙 Dark"}
            </button>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="text-xs font-bold tracking-wider uppercase text-gray-400 hover:text-red-600 transition-colors"
            >
              LOG OUT
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 flex flex-col w-full">{children}</main>
      </div>

      {/* Global Cmd+K Command Bar Modal */}
      <CommandBar isOpen={isCommandBarOpen} onClose={() => setIsCommandBarOpen(false)} />
    </div>
  );
}
