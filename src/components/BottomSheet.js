/**
 * BottomSheet.js
 * Phone-friendly sheet that slides up from the bottom instead of a
 * centered modal — easier to reach with one thumb in the kitchen.
 */

"use client";

import { useEffect } from "react";

export function BottomSheet({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title || "Sheet"}>
        <div className="sheet-handle" aria-hidden />
        {title ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 12,
            }}
          >
            <h2 className="section-title" style={{ fontSize: "1.35rem", margin: 0 }}>
              {title}
            </h2>
            <button type="button" className="btn btn-ghost" onClick={onClose} style={{ minHeight: 44, padding: "8px 12px" }}>
              Close
            </button>
          </div>
        ) : null}
        {children}
      </div>
    </>
  );
}
