"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FileSearch,
  SearchCode,
  BrainCircuit,
  ShieldAlert,
  SlidersHorizontal,
  Microscope,
  FileText,
  Settings,
  BookOpen,
  ChevronRight,
} from "lucide-react";

const primaryNav = [
  { name: "Overview", href: "/overview", icon: LayoutDashboard },
  { name: "Captures", href: "/captures", icon: FileSearch },
  { name: "Investigate", href: "/investigate", icon: SearchCode },
  { name: "Intelligence", href: "/intelligence", icon: BrainCircuit },
  { name: "Security Posture", href: "/posture", icon: ShieldAlert },
  { name: "Simulator", href: "/simulator", icon: SlidersHorizontal },
  { name: "Lab & Models", href: "/lab", icon: Microscope },
  { name: "Reports", href: "/reports", icon: FileText },
];

const secondaryNav = [
  { name: "Settings", href: "/settings", icon: Settings },
  { name: "Documentation", href: "/docs", icon: BookOpen },
];

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  return (
    <>
    {isOpen && <button type="button" aria-label="Close navigation menu overlay" onClick={() => setIsOpen(false)} className="fixed inset-0 z-40 bg-background/70 backdrop-blur-[2px] sm:hidden" />}
    <aside id="project-navigation" data-open={isOpen} className={cn("sidebar-motion relative flex h-full shrink-0 flex-col overflow-visible border-r border-surface-raised bg-surface", isOpen ? "w-64 max-sm:fixed max-sm:inset-y-0 max-sm:left-0 max-sm:z-50" : "w-16")}>
      <button type="button" onClick={() => setIsOpen(open => !open)} aria-label={isOpen ? "Collapse navigation menu" : "Expand navigation menu"} title={isOpen ? "Collapse menu" : "Expand menu"} aria-expanded={isOpen} aria-controls="project-navigation" className="sidebar-toggle group absolute -right-3.5 top-7 z-40 flex h-7 w-7 items-center justify-center rounded-full border border-surface-feature bg-surface-raised text-text-secondary shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-interactive">
        <ChevronRight className="sidebar-toggle-icon h-4 w-4" aria-hidden="true" />
      </button>

      <div className={cn("sidebar-logo-row flex h-20 shrink-0 items-center border-b border-surface-raised", isOpen ? "justify-start px-3" : "justify-center px-2")}>
        <Link href="/overview" onClick={() => setIsOpen(false)} aria-label="Open RakshaSetu overview" title="RakshaSetu overview" className={cn("flex min-w-0 items-center rounded-xl py-2 transition-colors hover:bg-surface-raised motion-reduce:transition-none", isOpen ? "w-full gap-3 px-1" : "justify-center px-1.5")}>
          <Image src="/rakshasetu-mark.png" alt="" width={44} height={44} priority className="h-10 w-10 shrink-0 object-contain" />
          <span className={cn("sidebar-label overflow-hidden whitespace-nowrap text-base font-bold tracking-tight", isOpen ? "max-w-32 opacity-100" : "max-w-0 opacity-0")}><span className="text-text-primary">Raksha</span><span className="text-interactive">Setu</span></span>
        </Link>
      </div>

      <nav className={cn("sidebar-nav scrollbar-hidden flex-1 space-y-1.5 overflow-y-auto py-3", isOpen ? "px-3" : "px-1")} aria-label="Primary navigation">
        {primaryNav.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              aria-label={item.name}
              title={item.name}
              href={item.href}
              onClick={() => setIsOpen(false)}
              className={cn("nav-motion group relative flex items-center overflow-hidden rounded-lg py-2.5 text-sm font-medium", isOpen ? "gap-3 px-3" : "justify-center px-0", isActive && "is-active")}
            >
              {isActive && (
                <span className="nav-active-rail absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-md" aria-hidden="true" />
              )}
              <div className={cn(
                "flex items-center transition-colors duration-200",
                isOpen ? "w-full gap-3" : "justify-center",
                isActive 
                  ? "text-text-primary" 
                  : "text-text-secondary group-hover:text-text-primary"
              )}>
                <item.icon className="w-5 h-5 stroke-[1.5]" />
                <span className={cn("sidebar-label overflow-hidden whitespace-nowrap", isOpen ? "max-w-40 opacity-100" : "max-w-0 opacity-0")}>{item.name}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className={cn("sidebar-footer space-y-1.5 border-t border-surface-raised", isOpen ? "p-3" : "p-1.5")}>
        {secondaryNav.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              aria-label={item.name}
              title={item.name}
              href={item.href}
              onClick={() => setIsOpen(false)}
              className={cn("nav-motion group relative flex items-center overflow-hidden rounded-lg py-2.5 text-sm font-medium", isOpen ? "gap-3 px-3" : "justify-center px-0", isActive && "is-active")}
            >
              {isActive && (
                <span className="nav-active-rail absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-md" aria-hidden="true" />
              )}
              <div className={cn(
                "flex items-center transition-colors duration-200",
                isOpen ? "w-full gap-3" : "justify-center",
                isActive 
                  ? "text-text-primary" 
                  : "text-text-secondary group-hover:text-text-primary"
              )}>
                <item.icon className="w-5 h-5 stroke-[1.5]" />
                <span className={cn("sidebar-label overflow-hidden whitespace-nowrap", isOpen ? "max-w-40 opacity-100" : "max-w-0 opacity-0")}>{item.name}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
    </>
  );
}
