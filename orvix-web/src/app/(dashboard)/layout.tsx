"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { CreditCard, LogOut, Menu, Moon, Search, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useStoredUserName } from "@/lib/useStoredUserName";
import { findActiveNav } from "@/components/navigation/app-nav";
import { Sidebar, SidebarNav, initialsOf, useSidebarMeta } from "@/components/navigation/Sidebar";
import { CommandBar } from "@/components/navigation/CommandBar";
import { PaidPlansNotice } from "@/components/billing/PaidPlansNotice";
import { loadMe, needsOnboarding } from "@/lib/me";
import { logout } from "@/lib/logout";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isCommandBarOpen, setIsCommandBarOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const userName = useStoredUserName();
  const sidebarMeta = useSidebarMeta();
  // Engineers finish onboarding before anything else; nothing renders until that is known.
  const [isGateOpen, setIsGateOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadMe().then((me) => {
      if (cancelled) return;
      if (needsOnboarding(me)) router.replace("/onboarding");
      else setIsGateOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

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
    await logout();
    router.push("/");
  };

  if (!isGateOpen) {
    return <div className="min-h-screen bg-background" aria-busy="true" />;
  }

  // Focus Mode: Hide navigation if actively in an experience
  const isFocusMode = pathname?.includes("/experiences/active");

  if (isFocusMode) {
    return <div className="flex min-h-screen flex-col bg-background text-foreground">{children}</div>;
  }

  const { section, item } = findActiveNav(pathname);
  const fallbackTitle = (pathname?.split("/")[1] || "home").replace(/-/g, " ");

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar
        meta={sidebarMeta}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onOpenCommandBar={() => setIsCommandBarOpen(true)}
      />

      {/* Mobile navigation */}
      <Sheet open={isMobileNavOpen} onOpenChange={setIsMobileNavOpen}>
        <SheetContent side="left" className="w-72 gap-0 p-0">
          <div className="flex h-14 items-center border-b px-4">
            <SheetTitle className="text-base font-semibold tracking-tight">
              <span className="text-primary">{"//"}</span> Orvix
            </SheetTitle>
          </div>
          <div className="flex-1 overflow-y-auto">
            <SidebarNav activeIncidentCount={sidebarMeta.activeIncidentCount} onNavigate={() => setIsMobileNavOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-background/85 px-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => setIsMobileNavOpen(true)} aria-label="Open navigation">
              <Menu />
            </Button>
            <nav aria-label="Breadcrumb" className="type-small flex min-w-0 items-center gap-1.5">
              {section && <span className="hidden truncate text-muted-foreground sm:inline">{section.label}</span>}
              {section && <span className="hidden text-muted-foreground sm:inline">/</span>}
              <span className={`truncate font-medium text-foreground ${item ? "" : "capitalize"}`}>{item?.label ?? fallbackTitle}</span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => setIsCommandBarOpen(true)} className="hidden text-muted-foreground sm:inline-flex">
              <Search data-icon="inline-start" />
              Search
              <Kbd className="ml-2">⌘K</Kbd>
            </Button>
            <Button variant="ghost" size="icon-sm" className="sm:hidden" onClick={() => setIsCommandBarOpen(true)} aria-label="Search">
              <Search />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Toggle light or dark theme" title="Toggle theme">
              {/* Icons switch in CSS so server and client render identical markup. */}
              <Moon className="dark:hidden" />
              <Sun className="hidden dark:block" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-sm" className="rounded-full" aria-label={`Account menu, ${initialsOf(userName)}`} />}
              >
                <Avatar className="size-7">
                  <AvatarFallback className="bg-primary text-[11px] font-medium text-primary-foreground">
                    {initialsOf(userName)}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="truncate">{userName || "Your account"}</DropdownMenuLabel>
                  <DropdownMenuItem render={<Link href="/record" />}>
                    <UserRound />
                    Engineering record
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/billing" />}>
                    <CreditCard />
                    Plan and billing
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <PaidPlansNotice />
        <main id="main" tabIndex={-1} className="flex w-full flex-1 flex-col outline-none">{children}</main>
      </div>

      <CommandBar isOpen={isCommandBarOpen} onClose={() => setIsCommandBarOpen(false)} />
    </div>
  );
}
