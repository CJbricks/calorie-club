/**
 * recipes/[id]/cook/page.js
 * Kitchen cook mode: large type, servings scaler, check off ingredients
 * and steps, and keep the screen awake when the browser allows it.
 */

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useAppData } from "@/components/DataProvider";
import { formatIngredientLine, scaleIngredients } from "@/lib/ingredients";

export default function CookModePage() {
  const params = useParams();
  const { ready, recipes } = useAppData();
  const recipe = useMemo(
    () => recipes.find((r) => r.id === params.id),
    [recipes, params.id],
  );
  const [servingsOverride, setServingsOverride] = useState(null);
  const [checkedIng, setCheckedIng] = useState({});
  const [checkedStep, setCheckedStep] = useState({});
  const [wakeStatus, setWakeStatus] = useState("");

  useEffect(() => {
    let lock = null;
    let stopped = false;
    async function requestWake() {
      try {
        if (!("wakeLock" in navigator)) {
          setWakeStatus("Screen lock not supported here");
          return;
        }
        lock = await navigator.wakeLock.request("screen");
        if (stopped) {
          await lock.release();
          return;
        }
        setWakeStatus("Keeping screen awake");
        lock.addEventListener("release", () => {
          if (!stopped) setWakeStatus("Screen may sleep");
        });
      } catch {
        setWakeStatus("Could not keep screen awake");
      }
    }
    requestWake();
    const onVis = () => {
      if (document.visibilityState === "visible") requestWake();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVis);
      lock?.release?.().catch(() => {});
    };
  }, []);

  if (!ready) return <LoadingScreen />;
  if (!recipe) {
    return (
      <div className="app-shell" style={{ padding: 16 }}>
        <h1 className="section-title">Recipe not found</h1>
        <Link href="/">Back</Link>
      </div>
    );
  }

  const baseServings = Number(recipe.servings) || 1;
  const liveServings = Number(servingsOverride ?? baseServings) || baseServings;
  const ingredients = scaleIngredients(recipe.ingredients, baseServings, liveServings);

  return (
    <div className="app-shell" style={{ padding: "12px 16px calc(24px + var(--safe-bottom))" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
        <Link href={`/recipes/${recipe.id}`} className="btn btn-ghost" style={{ minHeight: 44 }}>
          ← Done
        </Link>
        <span className="muted" style={{ fontSize: "0.8rem", alignSelf: "center" }}>
          {wakeStatus}
        </span>
      </div>

      <h1 className="section-title" style={{ fontSize: "1.8rem" }}>
        {recipe.title}
      </h1>

      <div className="card" style={{ padding: 14, marginBottom: 16 }}>
        <div style={{ fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: "0.75rem" }}>
          Servings
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minWidth: 48 }}
            onClick={() => setServingsOverride(Math.max(1, liveServings - 1))}
            aria-label="Fewer servings"
          >
            −
          </button>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            value={liveServings}
            onChange={(e) => setServingsOverride(Math.max(1, Number(e.target.value) || 1))}
            style={{ width: 72, textAlign: "center", fontSize: "1.25rem", minHeight: 48 }}
          />
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minWidth: 48 }}
            onClick={() => setServingsOverride(liveServings + 1)}
            aria-label="More servings"
          >
            +
          </button>
        </div>
      </div>

      <h2 className="section-title" style={{ fontSize: "1.35rem" }}>
        Ingredients
      </h2>
      {ingredients.map((ing) => {
        const key = ing.id || ing.item;
        const done = Boolean(checkedIng[key]);
        return (
          <label key={key} className={`check-row kitchen-text ${done ? "done" : ""}`}>
            <input
              type="checkbox"
              checked={done}
              onChange={() => setCheckedIng((c) => ({ ...c, [key]: !c[key] }))}
            />
            <span>{formatIngredientLine(ing)}</span>
          </label>
        );
      })}

      <h2 className="section-title" style={{ fontSize: "1.35rem", marginTop: 24 }}>
        Steps
      </h2>
      {(recipe.steps || []).map((step, index) => {
        const done = Boolean(checkedStep[step.id]);
        return (
          <label key={step.id} className={`check-row kitchen-text ${done ? "done" : ""}`}>
            <input
              type="checkbox"
              checked={done}
              onChange={() => setCheckedStep((c) => ({ ...c, [step.id]: !c[step.id] }))}
            />
            <span>
              <strong style={{ color: "var(--accent)" }}>{index + 1}.</strong> {step.text}
            </span>
          </label>
        );
      })}

      {recipe.prepNotes ? (
        <div className="card" style={{ padding: 14, marginTop: 20 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Prep notes</div>
          <div className="kitchen-text" style={{ whiteSpace: "pre-wrap" }}>
            {recipe.prepNotes}
          </div>
        </div>
      ) : null}
    </div>
  );
}
