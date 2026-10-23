"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useStoredUserName } from "@/lib/useStoredUserName";
import { useMe } from "@/lib/me";
import { findActiveNav, isNavItemActive, visibleNav } from "./app-nav";

export interface UserProfile {
  companyName: string;
  currentTitle: string;
}

interface Incident {
  status?: string;
}

/** Name initials for the avatar. */
export function initialsOf(name: string, fallback = "O") {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || fallback
  );
}

/** Shell data: open incident count and the simulated title/company. Call once per layout. */
export function useSidebarMeta() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeIncidentCount, setActiveIncidentCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      (fetchWithAuth("/incidents") as Promise<Incident[]>).catch(() => [] as Incident[]),
      fetchWithAuth("/competencies/profile").catch(() => null),
    ]).then(([incidents, userProfile]) => {
      if (cancelled) return;
      if (Array.isArray(incidents)) {
        setActiveIncidentCount(incidents.filter((i) => i.status !== "RESOLVED" && i.status !== "POSTMORTEM").length);
      }
      // No company yet (not onboarded, or not an engineer): show no "title at company" line rather than a made-up one.
      if (userProfile?.companyName) {
        setProfile({
          companyName: userProfile.companyName,
          currentTitle: userProfile.companyRole || "Engineer",
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { profile, activeIncidentCount };
}

/** The navigation list. Used by the desktop sidebar and the mobile sheet. */
export function SidebarNav({
  collapsed = false,
  onNavigate,
  activeIncidentCount = 0,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  activeIncidentCount?: number;
}) {
  const pathname = usePathname();
  const { section: activeSection } = findActiveNav(pathname);
  const sections = visibleNav(useMe()?.role === "ADMIN");
  // Sections open on demand; the one holding the current page is open by default.
  const [openOverride, setOpenOverride] = useState<Record<string, boolean>>({});

  return (
    <nav className="flex flex-col gap-1 p-3" aria-label="Main">
      {sections.map((section) => {
        const Icon = section.icon;
        const isActiveSection = activeSection?.id === section.id;
        const open = openOverride[section.id] ?? isActiveSection;
        // Tools for mentors, reviewers and administrators sit below a divider.
        const isToolsSection = section.id === "teach" || section.id === "admin";

        if (collapsed) {
          return (
            <Tooltip key={section.id}>
              <TooltipTrigger
                render={
                  <Link
                    href={section.items[0].href}
                    aria-label={section.label}
                    className={cn(
                      "grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                      isActiveSection && "bg-sidebar-accent text-foreground",
                      isToolsSection && "mt-4"
                    )}
                  />
                }
              >
                <Icon className="size-4" />
              </TooltipTrigger>
              <TooltipContent side="right">{section.label}</TooltipContent>
            </Tooltip>
          );
        }

        return (
          <div key={section.id} className={cn("flex flex-col", isToolsSection && "mt-4 border-t pt-4")}>
            <button
              type="button"
              onClick={() => setOpenOverride((prev) => ({ ...prev, [section.id]: !open }))}
              aria-expanded={open}
              className={cn(
                "type-label flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors hover:bg-sidebar-accent",
                isActiveSection ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="flex-1 truncate">{section.label}</span>
              <ChevronDown className={cn("size-3.5 shrink-0 transition-transform duration-150 ease-snappy", !open && "-rotate-90")} />
            </button>
            {open && (
              <ul className="mb-1 ml-[18px] flex flex-col border-l pl-2">
                {section.items.map((item) => {
                  const active = isNavItemActive(item, pathname);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "type-small flex h-8 items-center justify-between gap-2 rounded-md px-2.5 transition-colors",
                          active
                            ? "bg-sidebar-accent font-medium text-foreground"
                            : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                        )}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.href === "/incidents" && activeIncidentCount > 0 && (
                          <span className="rounded-full bg-alert-soft px-1.5 text-[11px] font-medium text-alert-foreground">
                            {activeIncidentCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarUser({ collapsed, profile }: { collapsed: boolean; profile: UserProfile | null }) {
  const userName = useStoredUserName();

  return (
    <div className={cn("flex items-center gap-2.5 border-t p-3", collapsed && "justify-center")}>
      <Avatar className="size-8">
        <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">{initialsOf(userName)}</AvatarFallback>
      </Avatar>
      {!collapsed && (
        <div className="flex min-w-0 flex-col">
          <span className="type-small truncate font-medium text-foreground">{userName || profile?.currentTitle || "Engineer"}</span>
          {profile && (
            <span className="truncate text-[12px] text-muted-foreground">
              {profile.currentTitle} at {profile.companyName}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface SidebarProps {
  meta: { profile: UserProfile | null; activeIncidentCount: number };
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onOpenCommandBar: () => void;
}

/** Desktop sidebar (md and up). On small screens the same nav lives in a sheet. */
export function Sidebar({ meta, isCollapsed, onToggleCollapse, onOpenCommandBar }: SidebarProps) {
  return (
    <aside
      className={cn(
        "sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r bg-sidebar transition-[width] duration-200 ease-snappy md:flex",
        isCollapsed ? "w-[60px]" : "w-64"
      )}
    >
      <div className={cn("flex h-14 items-center border-b px-3", isCollapsed ? "justify-center" : "justify-between")}>
        {!isCollapsed && (
          <Link href="/today" className="px-1.5 text-base font-semibold tracking-tight text-foreground">
            <span className="text-primary">{"//"}</span> Orvix
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
        >
          {isCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
      </div>

      <div className="px-3 pt-3">
        {isCollapsed ? (
          <Button variant="ghost" size="icon" onClick={onOpenCommandBar} aria-label="Search">
            <Search />
          </Button>
        ) : (
          <button
            type="button"
            onClick={onOpenCommandBar}
            className="type-small flex h-9 w-full items-center gap-2 rounded-lg border bg-card px-2.5 text-muted-foreground shadow-xs transition-colors hover:text-foreground"
          >
            <Search className="size-3.5" />
            <span className="flex-1 text-left">Search</span>
            <Kbd>⌘K</Kbd>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        <SidebarNav collapsed={isCollapsed} activeIncidentCount={meta.activeIncidentCount} />
      </div>

      <SidebarUser collapsed={isCollapsed} profile={meta.profile} />
    </aside>
  );
}
