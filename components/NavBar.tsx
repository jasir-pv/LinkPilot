"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Home, Sparkles, CalendarClock, Brain, BarChart3 } from "lucide-react";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/studio", label: "Studio", icon: Sparkles },
  { href: "/schedule", label: "Schedule", icon: CalendarClock },
  { href: "/brain", label: "Brain", icon: Brain },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition",
                active ? "text-accent" : "text-muted"
              )}
            >
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-surface px-4 py-6 md:flex">
      <div className="mb-8 flex items-center gap-2 px-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-fg font-black">
          P
        </div>
        <div>
          <div className="text-sm font-bold leading-none">PBOS</div>
          <div className="text-[10px] text-muted">Brand Operating System</div>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-accent-soft/60 hover:text-fg"
              )}
            >
              <Icon size={18} strokeWidth={active ? 2.4 : 1.8} />
              {label}
            </Link>
          );
        })}
      </div>
      <div className="mt-auto rounded-xl bg-accent-soft/60 p-3 text-xs text-muted">
        <p className="font-semibold text-accent">Prototype</p>
        Simulated AI · in-memory data. Refresh-safe within a session.
      </div>
    </aside>
  );
}
