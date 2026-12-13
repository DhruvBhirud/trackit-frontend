"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, User } from "@/lib/api/client";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setUserDirect: (user: User | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refresh: async () => {},
  setUserDirect: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const setUserDirect = useCallback((nextUser: User | null) => {
    setUser(nextUser);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      } else if (res.status === 401) {
        setUser(null);
      }
    } catch {
      // Preserve existing user session across transient network errors.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const loadSession = async (allowRetry: boolean) => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setUser(data.user ?? null);
          setLoading(false);
          return;
        }
        if (res.status === 401) {
          setUser(null);
          setLoading(false);
          return;
        }
        if (allowRetry) {
          retryTimer = setTimeout(() => {
            if (active) void loadSession(false);
          }, 1500);
          return;
        }
      } catch {
        if (!active) return;
        if (allowRetry) {
          retryTimer = setTimeout(() => {
            if (active) void loadSession(false);
          }, 1500);
          return;
        }
      }
      if (active) setLoading(false);
    };

    void loadSession(true);
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const logout = useCallback(async () => {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, setUserDirect, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
