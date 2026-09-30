"use client";

import React, { createContext, useContext, useState, useEffect, useSyncExternalStore, ReactNode, useCallback } from "react";
import { Capture } from "@/types";

import { fetchCaptures, uploadCapture, createDemoCapture, deleteCapture, renameCapture } from "@/services/api";

export type TeamPerspective = "blue" | "red";

interface CaptureContextType {
  activeCapture: Capture | null;
  setActiveCapture: (capture: Capture | null) => void;
  availableCaptures: Capture[];
  isLoading: boolean;
  refreshCaptures: () => Promise<void>;
  upload: (file: File) => Promise<Capture>;
  createDemo: (options?: { name?: string; source?: string; sizeBytes?: number }) => Promise<Capture>;
  deleteCap: (id: string) => Promise<void>;
  renameCap: (id: string, name: string) => Promise<void>;
  teamPerspective: TeamPerspective;
  setTeamPerspective: (team: TeamPerspective) => void;
}

const CaptureContext = createContext<CaptureContextType | undefined>(undefined);

const perspectiveStorageKey = "rakshasetu-team-perspective";
const perspectiveChangeEvent = "rakshasetu-perspective-change";

function getPerspectiveSnapshot(): TeamPerspective {
  const saved = window.localStorage.getItem(perspectiveStorageKey);
  return saved === "red" ? "red" : "blue";
}

function subscribeToPerspective(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(perspectiveChangeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(perspectiveChangeEvent, callback);
  };
}

export function CaptureProvider({
  children,
  initialCaptures,
}: {
  children: ReactNode;
  initialCaptures?: Capture[];
}) {
  const [availableCaptures, setAvailableCaptures] = useState<Capture[]>(
    initialCaptures && initialCaptures.length > 0 ? initialCaptures : []
  );
  const [activeCapture, setActiveCapture] = useState<Capture | null>(
    initialCaptures && initialCaptures.length > 0 ? initialCaptures[0] : null
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const teamPerspective = useSyncExternalStore(subscribeToPerspective, getPerspectiveSnapshot, (): TeamPerspective => "blue");

  useEffect(() => {
    document.documentElement.dataset.perspective = teamPerspective;
    return () => { delete document.documentElement.dataset.perspective; };
  }, [teamPerspective]);

  const setTeamPerspective = useCallback((team: TeamPerspective) => {
    window.localStorage.setItem(perspectiveStorageKey, team);
    window.dispatchEvent(new Event(perspectiveChangeEvent));
  }, []);

  const refreshCaptures = useCallback(async () => {
    try {
      setIsLoading(true);
      const caps = await fetchCaptures();
      if (caps) {
        setAvailableCaptures(caps);
        setActiveCapture((prev) => {
          if (!prev) return caps[0] || null;
          const found = caps.find((c) => c.id === prev.id);
          return found || caps[0] || null;
        });
      }
    } catch (err) {
      console.warn("Could not fetch captures from API, retaining last fetched data:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void refreshCaptures(), 0);
    return () => clearTimeout(timer);
  }, [refreshCaptures]);

  const upload = useCallback(async (file: File) => {
    try {
      const newCap = await uploadCapture(file);
      setActiveCapture(newCap);
      return newCap;
    } finally { await refreshCaptures(); }
  }, [refreshCaptures]);

  const createDemo = useCallback(async (options?: { name?: string; source?: string; sizeBytes?: number }) => {
    const newCap = await createDemoCapture(options);
    await refreshCaptures();
    setActiveCapture(newCap);
    return newCap;
  }, [refreshCaptures]);

  const deleteCap = useCallback(async (id: string) => {
    await deleteCapture(id);
    await refreshCaptures();
  }, [refreshCaptures]);

  const renameCap = useCallback(async (id: string, name: string) => {
    const updated = await renameCapture(id, name);
    setAvailableCaptures(captures => captures.map(capture => capture.id === id ? updated : capture));
    setActiveCapture(capture => capture?.id === id ? updated : capture);
  }, []);

  return (
    <CaptureContext.Provider
      value={{
        activeCapture,
        setActiveCapture,
        availableCaptures,
        isLoading,
        refreshCaptures,
        upload,
        createDemo,
        deleteCap,
        renameCap,
        teamPerspective,
        setTeamPerspective,
      }}
    >
      {children}
    </CaptureContext.Provider>
  );
}

export function useCapture() {
  const context = useContext(CaptureContext);
  if (context === undefined) {
    throw new Error("useCapture must be used within a CaptureProvider");
  }
  return context;
}
