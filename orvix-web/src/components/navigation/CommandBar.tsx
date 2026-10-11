"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface CommandItem {
  id: string;
  title: string;
  category: "Workspace" | "Operations" | "Company" | "Progression" | "Mentorship";
  href: string;
  icon: string;
  description?: string;
}

const COMMANDS: CommandItem[] = [
  { id: "ws", title: "Active Assignment Workspace", category: "Workspace", href: "/journey/workspace", icon: "", description: "Work on current sprint tickets and acceptance criteria" },
  { id: "pr", title: "Pull Requests & Review Iterations", category: "Workspace", href: "/journey/workspace/pull-request", icon: "", description: "View PR diffs and human engineering reviews" },
  { id: "inc", title: "Production Incident Center", category: "Operations", href: "/incidents", icon: "", description: "Respond to live outages and reliability scenarios" },
  { id: "comp", title: "Company World Overview", category: "Company", href: "/journey/company", icon: "", description: "Explore simulated engineering organization" },
  { id: "arch", title: "System Architecture Map", category: "Company", href: "/journey/company/architecture", icon: "", description: "View service topology, databases, and dependencies" },
  { id: "prod", title: "Products & Engineering Teams", category: "Company", href: "/journey/company/product", icon: "", description: "Inspect products, teams, and domain context" },
  { id: "skills", title: "Engineering Competencies & Level", category: "Progression", href: "/competency", icon: "", description: "Track 12 core competencies and promotion criteria" },
  { id: "time", title: "Timeline & Activity Feed", category: "Progression", href: "/timeline", icon: "", description: "Chronological log of work and review submissions" },
  { id: "rev", title: "Peer Review Queue", category: "Progression", href: "/reviewer", icon: "", description: "Conduct engineering reviews for peers" },
  { id: "mentor", title: "Find a Mentor", category: "Mentorship", href: "/mentors", icon: "", description: "Discover published staff/principal mentors and book sessions" },
  { id: "sessions", title: "My Mentorship Sessions", category: "Mentorship", href: "/sessions", icon: "", description: "View upcoming & past 1-on-1 mentorship sessions" },
  { id: "mentor-hub", title: "Mentor Hub & Scheduling", category: "Mentorship", href: "/mentor/scheduling", icon: "", description: "Connect Calendly scheduling and manage mentor profile" },
];

export function CommandBar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = COMMANDS.filter(cmd =>
    cmd.title.toLowerCase().includes(query.toLowerCase()) ||
    cmd.category.toLowerCase().includes(query.toLowerCase()) ||
    (cmd.description && cmd.description.toLowerCase().includes(query.toLowerCase()))
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex(prev => (prev < filtered.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex(prev => (prev > 0 ? prev - 1 : filtered.length - 1));
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        router.push(filtered[selectedIndex].href);
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filtered, selectedIndex, router, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-20 px-4 animate-in fade-in duration-150">
      <div
        className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
          <span className="text-gray-400 text-sm font-mono">🔍</span>
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search commands, destinations, or incident scenarios... (Press Esc to close)"
            className="w-full bg-transparent text-sm text-gray-900 dark:text-white focus:outline-none placeholder-gray-400 font-sans"
            autoFocus
          />
          <kbd className="px-2 py-0.5 text-[10px] font-mono text-gray-400 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 divide-y divide-gray-50 dark:divide-gray-800/50">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-400 font-mono">
              No matching destinations found.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={cmd.id}
                  onClick={() => {
                    router.push(cmd.href);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-3 rounded-xl cursor-pointer flex items-center justify-between transition-colors ${
                    isSelected
                      ? "bg-black text-white dark:bg-gray-800"
                      : "hover:bg-gray-50 dark:hover:bg-gray-800/50 text-gray-800 dark:text-gray-200"
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    {cmd.icon && <span className="text-lg">{cmd.icon}</span>}
                    <div>
                      <div className="font-bold text-xs font-sans">{cmd.title}</div>
                      {cmd.description && (
                        <div className={`text-[10px] line-clamp-1 ${isSelected ? "text-gray-300" : "text-gray-400"}`}>
                          {cmd.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                      isSelected
                        ? "bg-gray-700 text-gray-200"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-500"
                    }`}
                  >
                    {cmd.category}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 flex items-center justify-between text-[10px] text-gray-400 font-mono">
          <span>Use ↑ ↓ to navigate, Enter to select</span>
          <span>Orvix Platform Navigation</span>
        </div>
      </div>
    </div>
  );
}
