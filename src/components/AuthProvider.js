/**
 * AuthProvider.js
 * Session + household context for family sharing. When Supabase env vars
 * are missing this is a quiet no-op and the app stays local-only.
 */

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { fetchMyHousehold } from "@/lib/cloudSync";
import { ensureHousehold, joinHouseholdByInvite } from "@/lib/householdApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const configured = isSupabaseConfigured();
  const [ready, setReady] = useState(!configured);
  const [session, setSession] = useState(null);
  const [household, setHousehold] = useState(null);
  const [membership, setMembership] = useState(null);
  const [members, setMembers] = useState([]);
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  const refreshHousehold = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setHousehold(null);
      setMembership(null);
      setMembers([]);
      setUser(null);
      return null;
    }
    const info = await fetchMyHousehold(supabase);
    setUser(info?.user || null);
    setHousehold(info?.household || null);
    setMembership(info?.membership || null);
    setMembers(info?.members || []);
    return info;
  }, []);

  useEffect(() => {
    if (!configured) return undefined;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      Promise.resolve().then(() => setReady(true));
      return undefined;
    }

    let cancelled = false;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (cancelled) return;
        setSession(data.session || null);
        if (data.session) {
          try {
            let info = await fetchMyHousehold(supabase);
            if (!info?.household) {
              info = await ensureHousehold(supabase);
            }
            if (cancelled) return;
            setUser(info?.user || data.session.user);
            setHousehold(info?.household || null);
            setMembership(info?.membership || null);
            setMembers(info?.members || []);
          } catch (err) {
            if (!cancelled) setError(err?.message || "Could not load household.");
          }
        }
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Auth failed to start.");
        setReady(true);
      });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setUser(null);
        setHousehold(null);
        setMembership(null);
        setMembers([]);
        return;
      }
      try {
        let info = await fetchMyHousehold(supabase);
        if (!info?.household) info = await ensureHousehold(supabase);
        setUser(info?.user || nextSession.user);
        setHousehold(info?.household || null);
        setMembership(info?.membership || null);
        setMembers(info?.members || []);
        setError("");
      } catch (err) {
        setError(err?.message || "Could not load household.");
      }
    });

    return () => {
      cancelled = true;
      sub?.subscription?.unsubscribe?.();
    };
  }, [configured]);

  const signInWithMagicLink = useCallback(async (email, { next = "/" } = {}) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) throw new Error("Family sharing is not connected yet.");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const safeNext = String(next || "/").startsWith("/") ? String(next || "/") : "/";
    const { error: signError } = await supabase.auth.signInWithOtp({
      email: String(email || "").trim(),
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        shouldCreateUser: true,
      },
    });
    if (signError) throw signError;
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setHousehold(null);
    setMembership(null);
    setMembers([]);
  }, []);

  const joinWithInviteCode = useCallback(
    async (code) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Family sharing is not connected yet.");
      const joined = await joinHouseholdByInvite(supabase, code);
      await refreshHousehold();
      return joined;
    },
    [refreshHousehold],
  );

  const value = useMemo(
    () => ({
      configured,
      ready,
      error,
      session,
      user,
      household,
      membership,
      members,
      isSignedIn: Boolean(session?.user),
      signInWithMagicLink,
      signOut,
      refreshHousehold,
      joinWithInviteCode,
    }),
    [
      configured,
      ready,
      error,
      session,
      user,
      household,
      membership,
      members,
      signInWithMagicLink,
      signOut,
      refreshHousehold,
      joinWithInviteCode,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
