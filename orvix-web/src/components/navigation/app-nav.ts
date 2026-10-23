import type { LucideIcon } from "lucide-react";
import { Building2, GraduationCap, House, Hammer, ShieldCheck, TrendingUp, Users } from "lucide-react";

export interface AppNavItem {
  href: string;
  label: string;
  description: string;
  /** Match only this exact path (for parents of other nav routes). */
  exact?: boolean;
}

export interface AppNavSection {
  id: string;
  label: string;
  icon: LucideIcon;
  items: AppNavItem[];
  /** Shown only to administrators (the API enforces access regardless). */
  adminOnly?: boolean;
}

/** Single source for the sidebar, the mobile menu and the command bar. */
export const APP_NAV: AppNavSection[] = [
  {
    id: "home",
    label: "Home",
    icon: House,
    items: [
      { href: "/today", label: "Today", description: "One next step, work in review, and what to improve" },
      { href: "/journey", label: "Journey", description: "Your next experience, picked from your evidence", exact: true },
      { href: "/timeline", label: "Activity", description: "Everything you have worked on, in order" },
    ],
  },
  {
    id: "work",
    label: "Work",
    icon: Hammer,
    items: [
      { href: "/journey/workspace", label: "Assignment", description: "Your current sprint ticket and acceptance criteria", exact: true },
      { href: "/experiences", label: "Scenarios", description: "Engineering scenarios to work through" },
      { href: "/incidents", label: "Incidents", description: "Production incidents to triage and resolve" },
      { href: "/decisions", label: "Decisions", description: "Architecture decisions and their review" },
      { href: "/journey/workspace/pull-request", label: "Pull requests", description: "Your pull requests and review rounds" },
      { href: "/peer-reviews", label: "Peer reviews", description: "Review other engineers' pull requests" },
      { href: "/journey/catalog", label: "Tracks", description: "Engineering tracks you can join" },
    ],
  },
  {
    id: "progress",
    label: "Progress",
    icon: TrendingUp,
    items: [
      { href: "/competency", label: "Competencies", description: "Your level and the evidence behind it" },
      { href: "/reviews", label: "Reviews", description: "Feedback on your submissions" },
      { href: "/outcomes", label: "Outcomes", description: "What happened after your decisions shipped" },
      { href: "/record", label: "Engineering record", description: "A record of your work and growth" },
    ],
  },
  {
    id: "mentors",
    label: "Mentors",
    icon: Users,
    items: [
      { href: "/mentors", label: "Find a mentor", description: "Experienced engineers you can book" },
      { href: "/sessions", label: "My sessions", description: "Upcoming and past mentor sessions" },
    ],
  },
  {
    id: "company",
    label: "Company",
    icon: Building2,
    items: [
      { href: "/journey/company", label: "Overview", description: "The simulated company you work in", exact: true },
      { href: "/journey/company/architecture", label: "Architecture", description: "Services, databases and dependencies" },
      { href: "/journey/company/product", label: "Products", description: "Products and their domains" },
      { href: "/journey/company/team", label: "Team", description: "Your team and its people" },
    ],
  },
  {
    id: "teach",
    label: "Mentor and reviewer tools",
    icon: GraduationCap,
    items: [
      { href: "/reviewer", label: "Review queue", description: "Submissions waiting for your review" },
      { href: "/mentor/scheduling", label: "Mentor hub", description: "Your mentor profile and scheduling" },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    icon: ShieldCheck,
    adminOnly: true,
    items: [
      { href: "/admin", label: "Overview", description: "Users, AI mentor usage and sessions at a glance", exact: true },
      { href: "/admin/funnel", label: "Funnel", description: "Where engineers drop off, and which tickets lose them" },
      { href: "/admin/users", label: "Users", description: "Find accounts, change roles, suspend or sign out" },
      { href: "/admin/sessions", label: "Mentor sessions", description: "Booked sessions; cancel one if needed" },
      { href: "/admin/billing", label: "Billing", description: "Subscriptions, payments and granted Pro" },
      { href: "/admin/content", label: "Content", description: "Companies, tickets, scenarios, incidents and decisions" },
    { href: "/admin/mentors", label: "Mentor approvals", description: "Approve mentor profiles" },
      { href: "/admin/audit", label: "Audit log", description: "Who did what, and to whom" },
      { href: "/admin/integrations", label: "Integrations", description: "External services and credentials" },
    ],
  },
];

/** The sections this user sees. */
export function visibleNav(isAdmin: boolean): AppNavSection[] {
  return APP_NAV.filter((section) => !section.adminOnly || isAdmin);
}

export function isNavItemActive(item: AppNavItem, pathname: string | null): boolean {
  if (!pathname) return false;
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** The section and item for the current route, for breadcrumbs and auto-expanding. */
export function findActiveNav(pathname: string | null): { section?: AppNavSection; item?: AppNavItem } {
  for (const section of APP_NAV) {
    const item = section.items.find((i) => isNavItemActive(i, pathname));
    if (item) return { section, item };
  }
  return {};
}
