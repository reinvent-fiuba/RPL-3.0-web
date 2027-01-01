"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { currentToken, startSession, watchSession, type Token } from "@/lib/session";
import "@/lib/unsavedChanges"; // before Next listens to the back button; see there

type Profile = { id: number; name?: string; surname?: string; img_uri?: string; is_admin?: boolean };
type Course = Record<string, unknown>;

type StateKey = "token" | "profile" | "course" | "permissions";

interface AppState {
  token: Token | null;
  profile: Profile | null;
  course: Course | null;
  permissions: string[] | null;
  hydrated: boolean;
  set: (key: StateKey, value: unknown) => void;
}

const StateContext = createContext<AppState | null>(null);

export function StateProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<Token | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setToken(currentToken());
    setHydrated(true);
    return watchSession(setToken);
  }, []);

  const set = useCallback((key: StateKey, value: unknown) => {
    switch (key) {
      case "token":
        setToken(value as Token);
        startSession(value as Token);
        break;
      case "profile":
        setProfile(value as Profile);
        break;
      case "course":
        setCourse(value as Course);
        break;
      case "permissions":
        setPermissions(value as string[]);
        break;
    }
  }, []);

  return (
    <StateContext.Provider value={{ token, profile, course, permissions, hydrated, set }}>
      {children}
    </StateContext.Provider>
  );
}

export function useAppState(): AppState {
  const ctx = useContext(StateContext);
  if (!ctx) throw new Error("useAppState must be used within a StateProvider");
  return ctx;
}
