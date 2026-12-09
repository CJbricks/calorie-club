/**
 * og-source/page.js
 * Unlisted 1200×630 composition for regenerating the Open Graph /
 * Twitter share image. Renders Mezzotint CF via the Typekit kit in
 * the root layout (works on Vercel preview). Screenshot this page and
 * commit the result as opengraph-image.jpg / twitter-image.jpg.
 */

export const metadata = {
  title: "OG source — Calorie Club",
  robots: { index: false, follow: false },
};

export default function OgSourcePage() {
  return (
    <main
      className="og-source-root"
      data-og-source="true"
      style={{
        margin: 0,
        padding: 0,
        width: "100vw",
        minHeight: "100vh",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "flex-start",
        background: "#111",
      }}
    >
      <div
        id="og-canvas"
        style={{
          position: "relative",
          width: 1200,
          height: 630,
          overflow: "hidden",
          flexShrink: 0,
          // Site burnt orange (--accent / theme accent)
          background: "#EB4622",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/og-avocado-bg.jpg"
          alt=""
          width={1200}
          height={630}
          style={{
            position: "absolute",
            inset: 0,
            width: 1200,
            height: 630,
            objectFit: "cover",
            objectPosition: "center center",
          }}
        />

        {/* Soft dark scrim so cream title reads over orange + green */}
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 70% 55% at 50% 50%, rgba(46,44,44,0.40) 0%, rgba(46,44,44,0.16) 55%, rgba(46,44,44,0.06) 100%)",
          }}
        />

        <p
          id="og-title"
          style={{
            position: "absolute",
            inset: 0,
            margin: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontFamily: '"mezzotint-cf", "Libre Bodoni", Georgia, serif',
            fontWeight: 400,
            fontStyle: "normal",
            fontSize: 132,
            letterSpacing: "0.01em",
            lineHeight: 1,
            color: "#FAF3DE",
            textShadow:
              "0 2px 4px rgba(46,44,44,0.55), 0 8px 28px rgba(46,44,44,0.35)",
          }}
        >
          Calorie Club
        </p>
      </div>
    </main>
  );
}
