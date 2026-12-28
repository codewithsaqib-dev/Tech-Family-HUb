"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/constants";
import type { LoginPayload, RegisterPayload, User } from "@/types";

export interface AuthContextValue {
  user: User | null;
  /** True until the first session check has finished. */
  loading: boolean;
  login: (data: LoginPayload) => Promise<User | { ticket: string }>;
  loginCode: (ticket: string, code: string) => Promise<User>;
  register: (data: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  setUser: (user: User) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function hasSessionHint(): boolean {
  return document.cookie
    .split("; ")
    .some(
      (c) =>
        c.startsWith(`${SESSION_COOKIE}=`) &&
        c.length > SESSION_COOKIE.length + 1,
    );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.auth.me();
      setUserState(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403))
        setUserState(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!hasSessionHint()) {
      setLoading(false);
      return;
    }
    void refreshUser().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshUser]);

  /** Returns the user, or `{ ticket }` when the account needs its 6-digit code (#48). */
  const login = useCallback(async (data: LoginPayload) => {
    const res = await api.auth.login(data);
    if (res.ticket || !res.user) return { ticket: res.ticket ?? "" };
    setUserState(res.user);
    return res.user;
  }, []);

  const loginCode = useCallback(async (ticket: string, code: string) => {
    const res = await api.auth.loginCode(ticket, code);
    if (!res.user) throw new Error("Please log in again.");
    setUserState(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (data: RegisterPayload) => {
    const res = await api.auth.register(data);
    setUserState(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUserState(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      loginCode,
      register,
      logout,
      refreshUser,
      setUser: setUserState,
    }),
    [user, loading, login, loginCode, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
