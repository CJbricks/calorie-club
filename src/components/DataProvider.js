/**
 * DataProvider.js
 * Loads recipes, meal plan, eaten log, and shopping state from local
 * storage and exposes save helpers so every screen shares one source of
 * truth. Also auto-logs past meal-plan days into the eaten log once.
 */

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { pendingAutoLogs } from "@/lib/eaten";
import { withFavoriteToggled } from "@/lib/favorites";
import {
  exportData,
  importData,
  loadAppData,
  removeSampleData,
  saveAppData,
} from "@/lib/storage";
import { todayKey } from "@/lib/dates";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const persist = useCallback(async (updater) => {
    setData((current) => {
      const base = current || {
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
      const draft = typeof updater === "function" ? updater(structuredClone(base)) : updater;
      saveAppData(draft).catch(() => {});
      return draft;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAppData()
      .then(async (next) => {
        if (cancelled) return;
        // Auto-log past planned meals once (she can undo on the recipe).
        const pending = pendingAutoLogs(next.mealEntries, next.eatenLog, todayKey());
        if (pending.length) {
          next = {
            ...next,
            eatenLog: [...(next.eatenLog || []), ...pending],
          };
          await saveAppData(next);
        }
        if (cancelled) return;
        setData(next);
        setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Could not load saved data.");
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    const next = await loadAppData();
    setData(next);
    setReady(true);
    return next;
  }, []);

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
      data,
      recipes: data?.recipes || [],
      mealEntries: data?.mealEntries || [],
      eatenLog: data?.eatenLog || [],
      shopping: data?.shopping || {
        checkedKeys: [],
        manualItems: [],
        sectionOverrides: {},
        rangeStart: "",
        rangeEnd: "",
        savedLists: [],
        suppressPlanItems: false,
      },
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
        return next;
      },
      removeSampleData: async () => {
        const next = await removeSampleData();
        setData(next);
        return next;
      },
    }),
    [
      ready,
      error,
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
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useAppData must be used inside DataProvider");
  return ctx;
}
