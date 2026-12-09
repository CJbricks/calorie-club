/**
 * DataProvider.js
 * Loads recipes, meal plan, and shopping state from local storage and
 * exposes simple save helpers so every screen shares one source of truth.
 */

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  exportData,
  importData,
  loadAppData,
  removeSampleData,
  saveAppData,
} from "@/lib/storage";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const next = await loadAppData();
    setData(next);
    setReady(true);
    return next;
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Load from IndexedDB once on mount (external system sync).
    loadAppData()
      .then((next) => {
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

  const persist = useCallback(async (updater) => {
    setData((current) => {
      const base = current || {
        recipes: [],
        mealEntries: [],
        shopping: {
          checkedKeys: [],
          manualItems: [],
          sectionOverrides: {},
          rangeStart: "",
          rangeEnd: "",
          savedLists: [],
        },
        meta: {},
      };
      const draft = typeof updater === "function" ? updater(structuredClone(base)) : updater;
      // Fire-and-forget persist; UI already has the draft.
      saveAppData(draft).catch(() => {});
      return draft;
    });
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
        return d;
      });
    },
    [persist],
  );

  const setMealEntries = useCallback(
    async (entries) => {
      await persist((d) => {
        d.mealEntries = entries;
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

  const value = useMemo(
    () => ({
      ready,
      error,
      data,
      recipes: data?.recipes || [],
      mealEntries: data?.mealEntries || [],
      shopping: data?.shopping || {
        checkedKeys: [],
        manualItems: [],
        sectionOverrides: {},
        rangeStart: "",
        rangeEnd: "",
        savedLists: [],
      },
      refresh,
      upsertRecipe,
      deleteRecipe,
      setMealEntries,
      upsertMealEntry,
      removeMealEntry,
      updateShopping,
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
      setMealEntries,
      upsertMealEntry,
      removeMealEntry,
      updateShopping,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useAppData must be used inside DataProvider");
  return ctx;
}
