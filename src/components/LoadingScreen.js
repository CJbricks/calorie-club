/**
 * LoadingScreen.js
 * Simple first-paint placeholder while IndexedDB data loads.
 */

export function LoadingScreen({ message = "Opening Calorie Club…" }) {
  return (
    <div
      className="app-shell"
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: "100dvh",
        padding: 24,
        textAlign: "center",
      }}
    >
      <div>
        <div className="wordmark">Calorie Club</div>
        <p className="muted" style={{ marginTop: 12 }}>
          {message}
        </p>
      </div>
    </div>
  );
}
