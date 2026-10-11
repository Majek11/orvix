"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { useStoredUserName } from "@/lib/useStoredUserName";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  badge?: string;
  badgeColor?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onOpenCommandBar: () => void;
}

interface UserProfile {
  name?: string;
  email?: string;
  companyName?: string;
  rankOrder?: number;
  currentTitle?: string;
}

export function Sidebar({ isCollapsed, onToggleCollapse, onOpenCommandBar }: SidebarProps) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeIncidentCount, setActiveIncidentCount] = useState(0);
  const userName = useStoredUserName();

  useEffect(() => {
    async function loadSidebarMeta() {
      try {
        const [incidents, userProfile] = await Promise.all([
          fetchWithAuth("/incidents").catch(() => []),
          fetchWithAuth("/competency/profile").catch(() => null),
        ]);

        if (incidents && Array.isArray(incidents)) {
          const active = incidents.filter((i: any) => i.status !== "RESOLVED" && i.status !== "POSTMORTEM");
          setActiveIncidentCount(active.length);
        }

        if (userProfile) {
          setProfile({
            companyName: userProfile.companyName || "PayFlow",
            rankOrder: userProfile.rankOrder || 1,
            currentTitle: userProfile.currentTitle || "Junior Engineer",
          });
        }
      } catch (err) {
        // Fallback state
      }
    }
    loadSidebarMeta();
  }, []);

  const initials =
    userName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || `L${profile?.rankOrder || 1}`;

  const navGroups: NavGroup[] = [
    {
      title: "WORKSPACE",
      items: [
        { href: "/journey/workspace", label: "Active Assignment", icon: "" },
        { href: "/journey/workspace/pull-request", label: "Pull Requests & Review", icon: "" },
      ],
    },
    {
      title: "RELIABILITY & OPERATIONS",
      items: [
        {
          href: "/incidents",
          label: "Production Incidents",
          icon: "",
          badge: activeIncidentCount > 0 ? `${activeIncidentCount} Active` : undefined,
          badgeColor: "bg-red-500 text-white animate-pulse",
        },
      ],
    },
    {
      title: "HUMAN MENTORSHIP",
      items: [
        { href: "/mentors",           label: "Find a Mentor",      icon: "" },
        { href: "/sessions",          label: "My Sessions",        icon: "" },
        { href: "/mentor/scheduling", label: "Mentor Hub & Setup", icon: "" },
      ],
    },
    {
      title: "ENGINEERING LEADERSHIP",
      items: [
        { href: "/decisions", label: "Architecture Decisions", icon: "" },
        { href: "/outcomes",  label: "Engineering Outcomes",   icon: "" },
      ],
    },
    {
      title: "COMPANY WORLD",
      items: [
        { href: "/journey/company", label: "Company Overview", icon: "" },
        { href: "/journey/company/architecture", label: "System Architecture", icon: "" },
        { href: "/journey/company/product", label: "Products & Teams", icon: "" },
      ],
    },
    {
      title: "PROGRESSION & INTELLIGENCE",
      items: [
        { href: "/journey",    label: "Adaptive Journey",      icon: "" },
        { href: "/record",     label: "Engineering Record",    icon: "" },
        { href: "/competency", label: "Competencies & Level",  icon: "" },
        { href: "/timeline",   label: "Timeline & Activity",   icon: "" },
        { href: "/reviewer",   label: "Review Queue",          icon: "" },
      ],
    },
  ];

  return (
    <aside
      className={`bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between transition-all duration-300 z-40 sticky top-0 h-screen shrink-0 ${
        isCollapsed ? "w-16" : "w-64"
      }`}
    >
      {/* Sidebar Header */}
      <div>
        <div className="h-16 px-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          {!isCollapsed && (
            <Link href="/" className="font-extrabold text-base tracking-tight text-gray-900 dark:text-white flex items-center space-x-2">
              <span className="text-[#266DF0] font-mono text-sm font-black">//</span>
              <span className="font-mono text-sm uppercase tracking-wider font-extrabold">ORVIX</span>
            </Link>
          )}

          <button
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expand Sidebar (Cmd+B)" : "Collapse Sidebar (Cmd+B)"}
            className="p-2 text-gray-400 hover:text-[#266DF0] dark:hover:text-white rounded-lg hover:bg-blue-50 dark:hover:bg-gray-800 transition-colors mx-auto md:mx-0 font-mono text-xs"
          >
            {isCollapsed ? "→" : "←"}
          </button>
        </div>

        {/* Quick Command Trigger Button */}
        <div className="p-3 border-b border-gray-100 dark:border-gray-800">
          <button
            onClick={onOpenCommandBar}
            className={`w-full py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-500 dark:text-gray-400 flex items-center transition-colors hover:border-[#266DF0]/50 hover:text-[#266DF0] ${
              isCollapsed ? "justify-center px-0" : "justify-between px-3"
            }`}
          >
            <span className="font-sans text-xs">
              {!isCollapsed ? "Search commands..." : "🔍"}
            </span>
            {!isCollapsed && (
              <kbd className="text-[9px] font-mono bg-white dark:bg-gray-900 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700">
                ⌘K
              </kbd>
            )}
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="p-3 space-y-6 overflow-y-auto max-h-[calc(100vh-220px)]">
          {navGroups.map((group, idx) => (
            <div key={idx} className="space-y-1">
              {!isCollapsed && (
                <div className="px-3 text-[9px] font-mono font-extrabold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2">
                  {group.title}
                </div>
              )}
              {group.items.map(item => {
                // Exact matching for routes with sub-routes
                const isActive = item.href === "/journey/workspace"
                  ? pathname === "/journey/workspace"
                  : item.href === "/journey/company"
                  ? pathname === "/journey/company"
                  : item.href === "/decisions"
                  ? pathname === "/decisions" || pathname?.startsWith("/decisions/")
                  : pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all ${
                      isActive
                        ? "bg-[#266DF0] text-white font-bold shadow-xs"
                        : "text-gray-600 dark:text-gray-400 hover:bg-blue-50/60 dark:hover:bg-gray-800 hover:text-[#266DF0] font-medium"
                    } ${isCollapsed ? "justify-center" : ""}`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-white" : "bg-[#266DF0] opacity-40"} shrink-0`} />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!isCollapsed && item.badge && (
                      <span className={`px-2 py-0.5 text-[9px] font-extrabold rounded-full font-mono ${item.badgeColor}`}>
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer: User & Company Context */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50">
        {!isCollapsed ? (
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-[#266DF0] text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {initials}
            </div>
            <div className="overflow-hidden space-y-0.5">
              <div className="font-bold text-xs text-gray-900 dark:text-white truncate">
                {userName || profile?.currentTitle || "Engineer"}
              </div>
              <div className="text-[10px] text-gray-400 font-mono truncate">
                {profile ? `${profile.currentTitle} · ${profile.companyName}` : ""}
              </div>
            </div>
          </div>
        ) : (
          <div className="w-8 h-8 rounded-full bg-[#266DF0] text-white font-extrabold text-xs flex items-center justify-center mx-auto shadow-xs">
            {initials}
          </div>
        )}
      </div>
    </aside>
  );
}
