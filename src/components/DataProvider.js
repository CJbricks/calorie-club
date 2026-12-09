/**
 * DataProvider.js
 * Loads recipes, meal plan, eaten log, and shopping state. Local IndexedDB
 * is always the cache. When signed into Supabase, reads/writes also sync
 * to the household, with a one-time offer to upload existing local data.
 */

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import { cloudHouseholdHasData } from "@/lib/cloudMap";
import { pullHouseholdData, pushHouseholdData } from "@/lib/cloudSync";
import { todayKey } from "@/lib/dates";
import { pendingAutoLogs } from "@/lib/eaten";
import { withFavoriteToggled } from "@/lib/favorites";
import { shouldOfferLocalUpload } from "@/lib/household";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  exportData,
  importData,
  loadAppData,
  removeSampleData,
  resetMealPlan,
  saveAppData,
} from "@/lib/storage";

const DataContext = createContext(null);

function emptyBase() {
  return {
    recipes: [],
    mealEntries: [],
    eatenLog: [],
    shopping: {
      checkedKeys: [],
      manualItems: [],
      sectionOverrides: {},
      rangeStart: "",
      rangeEnd: "",
      savedLists: [],
      suppressPlanItems: false,
    },
    meta: {},
  };
}

export function DataProvider({ children }) {
  const { configured, isSignedIn, household, ready: authReady } = useAuth();
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [uploadOffer, setUploadOffer] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const dataRef = useRef(null);
  const householdIdRef = useRef(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    householdIdRef.current = household?.id || null;
  }, [household?.id]);

  const pushCloud = useCallback(async (root) => {
    const householdId = householdIdRef.current;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !householdId || !root) return;
    try {
      setSyncing(true);
      await pushHouseholdData(supabase, householdId, root);
      setSyncError("");
    } catch (err) {
      setSyncError(err?.message || "Could not sync to the household.");
    } finally {
      setSyncing(false);
    }
  }, []);

  const persist = useCallback(
    async (updater) => {
      let draft = null;
      setData((current) => {
        const base = current || emptyBase();
        draft = typeof updater === "function" ? updater(structuredClone(base)) : updater;
        return draft;
      });
      if (!draft) return;
      try {
        const saved = await saveAppData(draft);
        dataRef.current = saved;
        await pushCloud(saved);
      } catch {
        // Local save errors surface via refresh; keep UI responsive.
      }
    },
    [pushCloud],
  );

  const applyLocalRoot = useCallback(async (next) => {
    let root = next;
    const pending = pendingAutoLogs(root.mealEntries, root.eatenLog, todayKey());
    if (pending.length) {
      root = {
        ...root,
        eatenLog: [...(root.eatenLog || []), ...pending],
      };
      await saveAppData(root);
    }
    setData(root);
    dataRef.current = root;
    return root;
  }, []);

  // Initial local load (works with or without Supabase).
  useEffect(() => {
    let cancelled = false;
    loadAppData()
      .then(async (next) => {
        if (cancelled) return;
        await applyLocalRoot(next);
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Could not load saved data.");
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [applyLocalRoot]);

  const syncFromCloud = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const householdId = householdIdRef.current;
    if (!supabase || !householdId) return null;
    setSyncing(true);
    try {
      const remote = await pullHouseholdData(supabase, householdId);
      const local = dataRef.current || (await loadAppData());
      const remoteHasData = cloudHouseholdHasData({
        recipes: remote.recipes,
        mealEntries: remote.mealEntries,
        eatenLog: remote.eatenLog,
      });

      if (!remoteHasData && shouldOfferLocalUpload(local)) {
        setUploadOffer(true);
        setSyncError("");
        return local;
      }

      const merged = {
        ...remote,
        meta: {
          ...remote.meta,
          cloudUploadedAt: local.meta?.cloudUploadedAt || remote.meta?.cloudUploadedAt,
        },
      };
      const saved = await saveAppData(merged);
      setData(saved);
      dataRef.current = saved;
      setUploadOffer(false);
      setSyncError("");
      return saved;
    } catch (err) {
      setSyncError(err?.message || "Could not refresh household data.");
      return null;
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !configured || !isSignedIn || !household?.id || !ready) return undefined;
    let cancelled = false;
    Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        await syncFromCloud();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authReady, configured, isSignedIn, household?.id, ready, syncFromCloud]);

  // Refresh when the phone returns to the tab.
  useEffect(() => {
    if (!configured || !isSignedIn || !household?.id) return undefined;
    const onFocus = () => {
      syncFromCloud();
    };
    const onVis = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [configured, isSignedIn, household?.id, syncFromCloud]);

  const acceptLocalUpload = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const householdId = householdIdRef.current;
    const local = dataRef.current || (await loadAppData());
    if (!supabase || !householdId) return;
    setSyncing(true);
    try {
      await pushHouseholdData(supabase, householdId, local);
      const next = {
        ...local,
        meta: {
          ...local.meta,
          cloudUploadedAt: new Date().toISOString(),
        },
      };
      const saved = await saveAppData(next);
      setData(saved);
      dataRef.current = saved;
      setUploadOffer(false);
      setSyncError("");
    } catch (err) {
      setSyncError(err?.message || "Upload failed.");
    } finally {
      setSyncing(false);
    }
  }, []);

  const dismissLocalUpload = useCallback(async () => {
    const local = dataRef.current || (await loadAppData());
    const next = {
      ...local,
      meta: {
        ...local.meta,
        cloudUploadedAt: new Date().toISOString(),
      },
    };
    const saved = await saveAppData(next);
    setData(saved);
    dataRef.current = saved;
    setUploadOffer(false);
    await syncFromCloud();
  }, [syncFromCloud]);

  const refresh = useCallback(async () => {
    if (configured && isSignedIn && householdIdRef.current) {
      const remote = await syncFromCloud();
      if (remote) return remote;
    }
    const next = await loadAppData();
    setData(next);
    setReady(true);
    return next;
  }, [configured, isSignedIn, syncFromCloud]);

  const upsertRecipe = useCallback(
    async (recipe) => {
      await persist((d) => {
        const idx = d.recipes.findIndex((r) => r.id === recipe.id);
        const next = { ...recipe, updatedAt: new Date().toISOString() };
        if (idx >= 0) d.recipes[idx] = next;
        else d.recipes.unshift(next);
        return d;
      });
    },
    [persist],
  );

  const deleteRecipe = useCallback(
    async (id) => {
      await persist((d) => {
        d.recipes = d.recipes.filter((r) => r.id !== id);
        d.mealEntries = d.mealEntries.filter((e) => e.recipeId !== id);
        d.eatenLog = (d.eatenLog || []).filter((e) => e.recipeId !== id);
        return d;
      });
    },
    [persist],
  );

  const toggleRecipeFavorite = useCallback(
    async (id) => {
      await persist((d) => {
        const idx = d.recipes.findIndex((r) => r.id === id);
        if (idx < 0) return d;
        d.recipes[idx] = {
          ...withFavoriteToggled(d.recipes[idx]),
          updatedAt: new Date().toISOString(),
        };
        return d;
      });
    },
    [persist],
  );

  const upsertMealEntry = useCallback(
    async (entry) => {
      await persist((d) => {
        const idx = d.mealEntries.findIndex((e) => e.id === entry.id);
        if (idx >= 0) d.mealEntries[idx] = entry;
        else d.mealEntries.push(entry);
        return d;
      });
    },
    [persist],
  );

  const removeMealEntry = useCallback(
    async (id) => {
      await persist((d) => {
        d.mealEntries = d.mealEntries.filter((e) => e.id !== id);
        return d;
      });
    },
    [persist],
  );

  const updateShopping = useCallback(
    async (patch) => {
      await persist((d) => {
        d.shopping = { ...d.shopping, ...patch };
        return d;
      });
    },
    [persist],
  );

  const addEatenLog = useCallback(
    async (entry) => {
      await persist((d) => {
        d.eatenLog = [...(d.eatenLog || []), entry];
        return d;
      });
    },
    [persist],
  );

  const removeEatenLogMatch = useCallback(
    async ({ recipeId, date, mealSlot }) => {
      await persist((d) => {
        d.eatenLog = (d.eatenLog || []).filter(
          (e) =>
            !(
              e.recipeId === recipeId &&
              e.date === date &&
              (e.mealSlot || "") === (mealSlot || "")
            ),
        );
        return d;
      });
    },
    [persist],
  );

  const setEatenLog = useCallback(
    async (eatenLog) => {
      await persist((d) => {
        d.eatenLog = eatenLog;
        return d;
      });
    },
    [persist],
  );

  const value = useMemo(
    () => ({
      ready,
      error,
      syncError,
      syncing,
      uploadOffer,
      acceptLocalUpload,
      dismissLocalUpload,
      data,
      recipes: data?.recipes || [],
      mealEntries: data?.mealEntries || [],
      eatenLog: data?.eatenLog || [],
      shopping: data?.shopping || emptyBase().shopping,
      refresh,
      upsertRecipe,
      deleteRecipe,
      toggleRecipeFavorite,
      upsertMealEntry,
      removeMealEntry,
      updateShopping,
      addEatenLog,
      removeEatenLogMatch,
      setEatenLog,
      exportData,
      importData: async (payload) => {
        const next = await importData(payload);
        setData(next);
        dataRef.current = next;
        await pushCloud(next);
        return next;
      },
      removeSampleData: async () => {
        const next = await removeSampleData();
        setData(next);
        dataRef.current = next;
        await pushCloud(next);
        return next;
      },
      resetMealPlan: async (options) => {
        const next = await resetMealPlan(options);
        setData(next);
        dataRef.current = next;
        await pushCloud(next);
        return next;
      },
    }),
    [
      ready,
      error,
      syncError,
      syncing,
      uploadOffer,
      acceptLocalUpload,
      dismissLocalUpload,
      data,
      refresh,
      upsertRecipe,
      deleteRecipe,
      toggleRecipeFavorite,
      upsertMealEntry,
      removeMealEntry,
      updateShopping,
      addEatenLog,
      removeEatenLogMatch,
      setEatenLog,
      pushCloud,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useAppData must be used inside DataProvider");
  return ctx;
}
