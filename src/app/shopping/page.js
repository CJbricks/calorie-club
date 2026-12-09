/**
 * shopping/page.js
 * Create Shopping List: pick a date range from the meal plan, combine
 * and scale ingredients, check items off, then get the list off the
 * phone via Save to Phone (Web Share), Text List (sms:), Copy, or
 * Download .txt — plus save a copy inside the app for later. Clear
 * blanks the current list (with confirm) without touching recipes or
 * the meal plan.
 */

"use client";

import {
  DialogActionTrigger,
  DialogBackdrop,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogPositioner,
  DialogRoot,
  DialogTitle,
  Portal,
} from "@chakra-ui/react";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageHero } from "@/components/PageHero";
import { useAppData } from "@/components/DataProvider";
import { STORE_SECTIONS } from "@/lib/constants";
import { addDays, todayKey, weekKeys } from "@/lib/dates";
import { entriesInRange } from "@/lib/plan";
import {
  buildShoppingList,
  clearCurrentShoppingList,
  groupBySection,
  itemKey,
  mergeShoppingState,
  shoppingListHasItems,
} from "@/lib/shopping";
import {
  copyText,
  downloadTextFile,
  formatListPlainText,
  openSmsWithList,
  shareText,
} from "@/lib/share";
import { formatQuantity, normalizeUnit } from "@/lib/units";

export default function ShoppingPage() {
  const { ready, recipes, mealEntries, shopping, updateShopping } = useAppData();
  const week = weekKeys(todayKey());
  // Local edits win; otherwise fall back to the range saved from Meal Plan.
  const [rangeDraft, setRangeDraft] = useState(null);
  const rangeStart = rangeDraft?.start || shopping.rangeStart || week[0];
  const rangeEnd = rangeDraft?.end || shopping.rangeEnd || week[6];
  const setRangeStart = (start) => setRangeDraft((d) => ({ start, end: d?.end || rangeEnd }));
  const setRangeEnd = (end) => setRangeDraft((d) => ({ start: d?.start || rangeStart, end }));
  const [manualName, setManualName] = useState("");
  const [status, setStatus] = useState("");
  const [generated, setGenerated] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const planEntries = useMemo(
    () => entriesInRange(mealEntries, rangeStart, rangeEnd),
    [mealEntries, rangeStart, rangeEnd],
  );

  const baseList = useMemo(
    () =>
      buildShoppingList(planEntries, recipes, {
        sectionOverrides: shopping.sectionOverrides || {},
      }),
    [planEntries, recipes, shopping.sectionOverrides],
  );

  const items = useMemo(
    () =>
      mergeShoppingState(baseList, {
        checkedKeys: shopping.checkedKeys || [],
        manualItems: shopping.manualItems || [],
        sectionOverrides: shopping.sectionOverrides || {},
        suppressPlanItems: Boolean(shopping.suppressPlanItems),
      }),
    [baseList, shopping],
  );

  const groups = useMemo(() => groupBySection(items), [items]);
  const plainText = useMemo(
    () => formatListPlainText(items, { title: `Shopping list (${rangeStart} to ${rangeEnd})` }),
    [items, rangeStart, rangeEnd],
  );

  if (!ready) return <LoadingScreen />;

  async function persistRange() {
    await updateShopping({
      rangeStart,
      rangeEnd,
      suppressPlanItems: false,
    });
    setGenerated(true);
    setStatus(`List ready for ${planEntries.length} planned meal${planEntries.length === 1 ? "" : "s"}.`);
  }

  async function confirmClearList() {
    await updateShopping(clearCurrentShoppingList(shopping));
    setGenerated(false);
    setConfirmClearOpen(false);
    setStatus("Shopping list cleared. Build again when you’re ready.");
  }

  const hasListItems = shoppingListHasItems(items);

  async function toggleChecked(key) {
    const set = new Set(shopping.checkedKeys || []);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    await updateShopping({ checkedKeys: [...set] });
  }

  async function changeSection(key, section) {
    const overrides = { ...(shopping.sectionOverrides || {}), [key.replace(/^\|/, "").split("|").pop() || key]: section };
    // Prefer stable item-name keys for overrides
    const item = items.find((i) => i.key === key);
    const nameKey = String(item?.item || "")
      .trim()
      .toLowerCase();
    if (nameKey) overrides[nameKey] = section;
    await updateShopping({ sectionOverrides: overrides });
  }

  async function addManual() {
    const name = manualName.trim();
    if (!name) return;
    const id = `manual-${Date.now().toString(36)}`;
    const key = `manual-${id}`;
    const next = [
      ...(shopping.manualItems || []),
      {
        id,
        key,
        item: name,
        quantity: "",
        unit: "",
        section: "other",
        note: "",
        manual: true,
        checked: false,
      },
    ];
    await updateShopping({ manualItems: next });
    setManualName("");
  }

  async function saveInApp() {
    const saved = {
      id: `list-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      rangeStart,
      rangeEnd,
      text: plainText,
      items: items.map((i) => ({
        item: i.item,
        quantity: i.quantity,
        unit: i.unit,
        section: i.section,
        note: i.note,
        checked: i.checked,
        manual: i.manual,
      })),
    };
    await updateShopping({
      savedLists: [saved, ...(shopping.savedLists || [])].slice(0, 20),
      rangeStart,
      rangeEnd,
    });
    setStatus("Saved inside Calorie Club.");
  }

  async function onSaveToPhone() {
    const result = await shareText(plainText, "Shopping list");
    if (result.ok) {
      setStatus("Shared to your phone.");
      return;
    }
    if (result.method === "share-abort") {
      setStatus("Share canceled.");
      return;
    }
    setStatus("Share not available — use Copy, Text List, or Download.");
  }

  async function onCopy() {
    await copyText(plainText);
    setStatus("Copied to clipboard.");
  }

  function onDownload() {
    downloadTextFile(plainText, `calorie-club-shopping-${rangeStart}.txt`);
    setStatus("Download started.");
  }

  function onTextList() {
    openSmsWithList(plainText);
    setStatus("Opening Messages…");
  }

  return (
    <AppShell>
      <PageHero
        title="Shopping List"
        subtitle="Everything we need, all in one place."
        imageSrc="/hero-avocado.jpg"
        imageAlt="Half an avocado on a pink background"
        objectPosition="50% 50%"
        overlay="avocado"
        priority
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
          gap: 12,
          width: "100%",
        }}
      >
        <div className="field" style={{ minWidth: 0 }}>
          <label htmlFor="start">From</label>
          <input
            id="start"
            type="date"
            value={rangeStart}
            onChange={(e) => setRangeStart(e.target.value)}
            style={{ width: "100%", maxWidth: "100%", boxSizing: "border-box" }}
          />
        </div>
        <div className="field" style={{ minWidth: 0 }}>
          <label htmlFor="end">To</label>
          <input
            id="end"
            type="date"
            value={rangeEnd}
            onChange={(e) => setRangeEnd(e.target.value)}
            style={{ width: "100%", maxWidth: "100%", boxSizing: "border-box" }}
          />
        </div>
      </div>

      <div className="chip-row" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className="chip"
          onClick={() => {
            const w = weekKeys(todayKey());
            setRangeStart(w[0]);
            setRangeEnd(w[6]);
          }}
        >
          This week
        </button>
        <button
          type="button"
          className="chip"
          onClick={() => {
            const t = todayKey();
            setRangeStart(t);
            setRangeEnd(addDays(t, 6));
          }}
        >
          Next 7 days
        </button>
      </div>

      <button type="button" className="btn btn-accent btn-block" onClick={persistRange} style={{ marginBottom: 16 }}>
        Build list from plan
      </button>

      {status ? (
        <p className="card" style={{ padding: 12, marginBottom: 12 }} role="status">
          {status}
        </p>
      ) : null}

      <div className="card" style={{ padding: 12, marginBottom: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase", fontSize: "0.75rem" }}>
          Get this list off your phone
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          <button type="button" className="btn btn-accent btn-block" onClick={onSaveToPhone}>
            Save to Phone
          </button>
          <button type="button" className="btn btn-block" onClick={onTextList}>
            Text List
          </button>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-block" onClick={onCopy}>
              Copy
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={onDownload}>
              Download .txt
            </button>
          </div>
          <button type="button" className="btn btn-ghost btn-block" onClick={saveInApp}>
            Save inside app
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="manual">Add manual item</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            id="manual"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="e.g. paper towels"
          />
          <button type="button" className="btn" onClick={addManual} style={{ flexShrink: 0 }}>
            Add
          </button>
        </div>
      </div>

      <div className="shopping-list-header">
        <h2 className="section-title" style={{ fontSize: "1.25rem", margin: 0 }}>
          Your list
        </h2>
        <button
          type="button"
          className="btn btn-ghost shopping-clear-btn"
          disabled={!hasListItems}
          onClick={() => setConfirmClearOpen(true)}
        >
          Clear
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="card" style={{ padding: 16 }}>
          <p style={{ margin: 0 }}>
            {shopping.suppressPlanItems
              ? "List is blank. Tap “Build list from plan” or add a manual item to start fresh."
              : generated || planEntries.length === 0
                ? "No ingredients in this range yet. Plan some meals, then build the list."
                : "Tap “Build list from plan” to combine ingredients."}
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.id} style={{ marginBottom: 18 }}>
            <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
              {group.label}
            </h2>
            {group.items.map((item) => {
              const key = item.key || itemKey(item);
              const label = [formatQuantity(item.quantity), normalizeUnit(item.unit), item.item]
                .filter(Boolean)
                .join(" ");
              return (
                <div key={key} className={`check-row ${item.checked ? "done" : ""}`}>
                  <input
                    type="checkbox"
                    checked={Boolean(item.checked)}
                    onChange={() => toggleChecked(key)}
                    aria-label={label}
                  />
                  <div style={{ flex: 1 }}>
                    <div>{label}</div>
                    {item.note ? <div className="muted">{item.note}</div> : null}
                    <label className="muted" style={{ display: "block", marginTop: 6, fontSize: "0.75rem" }}>
                      Section{" "}
                      <select
                        value={item.section || "other"}
                        onChange={(e) => changeSection(key, e.target.value)}
                        style={{ minHeight: 36, marginLeft: 6 }}
                      >
                        {STORE_SECTIONS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </section>
        ))
      )}

      <DialogRoot
        open={confirmClearOpen}
        onOpenChange={(details) => setConfirmClearOpen(details.open)}
        placement="center"
        motionPreset="slide-in-bottom"
      >
        <Portal>
          <DialogBackdrop />
          <DialogPositioner>
            <DialogContent className="shopping-clear-dialog" maxW="360px" mx="16px">
              <DialogHeader>
                <DialogTitle>Clear shopping list?</DialogTitle>
              </DialogHeader>
              <DialogBody>
                <p style={{ margin: 0 }}>
                  Clear the whole shopping list? Checked items and manual adds will be removed. Recipes and
                  the meal plan stay put.
                </p>
              </DialogBody>
              <DialogFooter gap="8px">
                <DialogActionTrigger asChild>
                  <button type="button" className="btn btn-ghost btn-block">
                    Cancel
                  </button>
                </DialogActionTrigger>
                <button type="button" className="btn btn-danger btn-block" onClick={confirmClearList}>
                  Clear
                </button>
              </DialogFooter>
            </DialogContent>
          </DialogPositioner>
        </Portal>
      </DialogRoot>

      {(shopping.savedLists || []).length > 0 ? (
        <section style={{ marginTop: 28 }}>
          <h2 className="section-title" style={{ fontSize: "1.25rem" }}>
            Saved in app
          </h2>
          {(shopping.savedLists || []).map((list) => (
            <div key={list.id} className="card" style={{ padding: 12, marginBottom: 8 }}>
              <div style={{ fontWeight: 700 }}>
                {list.rangeStart} → {list.rangeEnd}
              </div>
              <div className="muted" style={{ fontSize: "0.85rem", marginBottom: 8 }}>
                {new Date(list.createdAt).toLocaleString()}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={async () => {
                  await copyText(list.text);
                  setStatus("Copied a saved list.");
                }}
              >
                Copy saved list
              </button>
            </div>
          ))}
        </section>
      ) : null}
    </AppShell>
  );
}
