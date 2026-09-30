"use client";

import { useState, useEffect, useRef } from "react";
import {
  Search,
  CircleCheck,
  Database,
  ChevronDown,
  Loader2,
  Lock,
  AlertTriangle,
  FileSearch,
  Crosshair,
  ShieldCheck,
} from "lucide-react";
import { useCapture } from "@/context/CaptureContext";
import { globalSearch, SearchResult } from "@/services/api";
import { useRouter } from "next/navigation";

export function ContextBar() {
  const { activeCapture, setActiveCapture, availableCaptures, teamPerspective, setTeamPerspective } = useCapture();

  // Capture selector dropdown
  const [isCaptureMenuOpen, setIsCaptureMenuOpen] = useState(false);
  const captureMenuRef = useRef<HTMLDivElement>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedResult, setSelectedResult] = useState(-1);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Search debounce
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      return;
    }

    let isCurrent = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await globalSearch(searchQuery);
        if (isCurrent) {
          setSearchResults(results);
          setIsSearchOpen(true);
          setSelectedResult(-1);
        }
      } catch (err) {
        console.error("Global search error:", err);
      } finally {
        if (isCurrent) setIsSearching(false);
      }
    }, 250);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Click outside to close menus
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        captureMenuRef.current &&
        !captureMenuRef.current.contains(event.target as Node)
      ) {
        setIsCaptureMenuOpen(false);
      }
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectResult = (item: SearchResult) => {
    setIsSearchOpen(false);
    setSearchQuery("");

    if (item.captureId || item.type === "capture") {
      const cap = availableCaptures.find((c) => c.id === (item.captureId || item.id));
      if (cap) setActiveCapture(cap);
    }
    router.push(item.href);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsSearchOpen(false);
      return;
    }
    if (!searchResults.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setIsSearchOpen(true);
      setSelectedResult(index => (index + 1) % searchResults.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setIsSearchOpen(true);
      setSelectedResult(index => index <= 0 ? searchResults.length - 1 : index - 1);
    } else if (event.key === "Enter" && selectedResult >= 0) {
      event.preventDefault();
      handleSelectResult(searchResults[selectedResult]);
    }
  };

  return (
    <header className="h-14 border-b border-surface-raised bg-background flex items-center justify-between px-4 shrink-0 relative z-30">
      <div className="flex items-center gap-4 flex-1">
        {/* Selected Capture Context with Switcher Dropdown */}
        <div className="relative" ref={captureMenuRef}>
          <button
            onClick={() => setIsCaptureMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 text-sm text-text-primary hover:text-interactive transition-colors py-1 px-2 rounded hover:bg-surface-raised"
          >
            <Database className="w-4 h-4 text-text-secondary" />
            <span className="font-mono font-medium max-w-[120px] sm:max-w-[200px] truncate">
              {activeCapture ? activeCapture.name : "No Capture Selected"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-text-secondary" />
          </button>

          {isCaptureMenuOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-72 bg-surface border border-surface-raised rounded-lg shadow-xl py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-text-secondary uppercase tracking-wider border-b border-surface-raised">
                Switch Active Capture
              </div>
              <div className="max-h-60 overflow-y-auto py-1">
                {availableCaptures.map((cap) => (
                  <button
                    key={cap.id}
                    onClick={() => {
                      setActiveCapture(cap);
                      setIsCaptureMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-surface-raised transition-colors ${
                      activeCapture?.id === cap.id ? "bg-surface-raised font-medium" : ""
                    }`}
                  >
                    <span className="font-mono text-text-primary truncate mr-2">
                      {cap.name}
                    </span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                        cap.riskLevel === "High"
                          ? "bg-critical/20 text-critical"
                          : cap.riskLevel === "Medium"
                          ? "bg-warning/20 text-warning"
                          : "bg-success/20 text-success"
                      }`}
                    >
                      {cap.securityScore ?? "Unknown"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-surface-raised" />

        {/* Local analysis engine status */}
        <div className="hidden lg:flex items-center gap-2 rounded-full border border-success/20 bg-success/5 px-2.5 py-1 text-xs text-success" title="Analysis runs locally; uploaded captures are not sent to a cloud service">
          <CircleCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Local engine ready</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Global Live Search */}
        <div className="relative" ref={searchContainerRef}>
          <div className="relative overflow-hidden rounded-md border border-surface-raised focus-within:border-interactive transition-colors">
            {isSearching ? (
              <Loader2 className="w-3.5 h-3.5 text-interactive animate-spin absolute left-3 top-1/2 -translate-y-1/2 z-10" />
            ) : (
              <Search className="w-3.5 h-3.5 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 z-10" />
            )}
            <input
              type="text"
              aria-label="Search captures, IP addresses, SPIs, sessions, and findings"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSearchResults([]); setIsSearching(false); }}
              onKeyDown={handleSearchKeyDown}
              onFocus={() => {
                if (searchResults.length > 0) setIsSearchOpen(true);
              }}
              placeholder="Search IP, SPI, finding..."
              className="w-32 sm:w-48 lg:w-64 bg-surface py-1.5 pl-9 pr-3 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none"
            />
          </div>

          {/* Search Dropdown Results */}
          {isSearchOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute right-0 top-full mt-1.5 w-80 bg-surface border border-surface-raised rounded-lg shadow-2xl py-1 z-50 max-h-80 overflow-y-auto">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-text-secondary uppercase tracking-wider border-b border-surface-raised flex items-center justify-between">
                <span>Search Results</span>
                <span className="font-mono text-[10px]">{isSearching ? "Searching" : `${searchResults.length} found`}</span>
              </div>
              {searchResults.length > 0 ? <div className="py-1" role="listbox" aria-label="Search results">
                {searchResults.map((item) => (
                  <button
                    key={`${item.type}-${item.id}-${item.title}`}
                    onClick={() => handleSelectResult(item)}
                    role="option"
                    aria-selected={selectedResult === searchResults.indexOf(item)}
                    className={`w-full px-3 py-2 text-left transition-colors flex items-start gap-2.5 border-b border-surface-raised/40 last:border-none ${selectedResult === searchResults.indexOf(item) ? "bg-surface-feature" : "hover:bg-surface-raised"}`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === "capture" && (
                        <Database className="w-3.5 h-3.5 text-interactive" />
                      )}
                      {item.type === "session" && (
                        <Lock className="w-3.5 h-3.5 text-interactive" />
                      )}
                      {item.type === "finding" && (
                        <AlertTriangle className="w-3.5 h-3.5 text-warning" />
                      )}
                      {item.type === "sa" && (
                        <FileSearch className="w-3.5 h-3.5 text-success" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-text-primary truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-text-secondary truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div> : !isSearching && <div className="px-4 py-5 text-center text-xs text-text-secondary">No matching captures, sessions, SPIs, or findings.</div>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-md border border-surface-raised bg-surface p-0.5" role="group" aria-label="Analysis perspective">
          <button title="Blue Team perspective" aria-pressed={teamPerspective === "blue"} onClick={() => setTeamPerspective("blue")} className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium ${teamPerspective === "blue" ? "bg-interactive text-background" : "text-text-secondary hover:text-text-primary"}`}><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true"/><span className="hidden md:inline">Blue Team</span></button>
          <button title="Red Team perspective" aria-pressed={teamPerspective === "red"} onClick={() => setTeamPerspective("red")} className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium ${teamPerspective === "red" ? "bg-critical text-white" : "text-text-secondary hover:text-text-primary"}`}><Crosshair className="h-3.5 w-3.5" aria-hidden="true"/><span className="hidden md:inline">Red Team</span></button>
        </div>
      </div>
    </header>
  );
}
