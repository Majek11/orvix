"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { useMe } from "@/lib/me";
import { visibleNav } from "./app-nav";

function commandsFor(isAdmin: boolean) {
  return visibleNav(isAdmin).flatMap((section) =>
    section.items.map((item) => ({ ...item, section: section.label, icon: section.icon }))
  );
}

/**
 * Quick navigation (⌘K). Opened many times a day, so it appears instantly with no animation.
 * Mounted only while open, so the query and selection reset each time.
 */
export function CommandBar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;
  return <CommandPalette onClose={onClose} />;
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const isAdmin = useMe()?.role === "ADMIN";
  const commands = useMemo(() => commandsFor(isAdmin), [isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.section.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q)
    );
  }, [query, commands]);

  const go = (href: string) => {
    router.push(href);
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < filtered.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filtered.length - 1));
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        router.push(filtered[selectedIndex].href);
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filtered, selectedIndex, router, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Orvix"
        className="flex w-full max-w-xl flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b px-4">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search pages"
            aria-label="Search pages"
            className="type-body h-12 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
          <Kbd>Esc</Kbd>
        </div>

        <ul className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5" role="listbox" aria-label="Pages">
          {filtered.length === 0 ? (
            <li className="type-small px-3 py-8 text-center text-muted-foreground">No pages match &ldquo;{query}&rdquo;</li>
          ) : (
            filtered.map((cmd, i) => {
              const Icon = cmd.icon;
              const selected = i === selectedIndex;
              return (
                <li key={cmd.href} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => go(cmd.href)}
                    onMouseMove={() => setSelectedIndex(i)}
                    className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", selected && "bg-accent")}
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="type-small font-medium text-foreground">{cmd.label}</span>
                      <span className="truncate text-[12px] text-muted-foreground">{cmd.description}</span>
                    </span>
                    <span className="hidden shrink-0 text-[12px] text-muted-foreground sm:inline">{cmd.section}</span>
                    {selected && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
