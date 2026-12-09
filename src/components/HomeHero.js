/**
 * HomeHero.js
 * Short mobile-first hero for the Recipe Book landing view. Uses
 * public/hero-kitchen.jpg (couple cooking at a gas range). Cover-fit with
 * a focal position that keeps the people in frame on a ~390px phone crop,
 * plus a charcoal overlay so cream Libre Bodoni type stays legible.
 * A warm charcoal gradient sits behind the image as a soft fallback.
 */

"use client";

import Image from "next/image";
import { useState } from "react";

export function HomeHero() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      aria-label="Calorie Club"
      style={{
        position: "relative",
        width: "100vw",
        left: "50%",
        right: "50%",
        marginLeft: "-50vw",
        marginRight: "-50vw",
        // Short on phones so search + first recipes stay above the fold.
        height: "clamp(148px, 32vw, 240px)",
        marginBottom: 18,
        overflow: "hidden",
        background:
          "linear-gradient(135deg, #2E2C2C 0%, #4A3F35 45%, #EB4622 160%)",
      }}
    >
      {!imgFailed ? (
        <Image
          src="/hero-kitchen.jpg"
          alt="A man and woman cooking together at a gas range in a warm kitchen"
          fill
          priority
          sizes="100vw"
          style={{
            objectFit: "cover",
            // Couple sits left-of-center; bias the cover crop so a ~390px phone
            // slice keeps both people and the stove in frame.
            objectPosition: "38% 45%",
          }}
          onError={() => setImgFailed(true)}
        />
      ) : null}

      {/* Subtle charcoal veil so cream wordmark stays readable on the photo. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(46,44,44,0.38) 0%, rgba(46,44,44,0.58) 100%)",
          zIndex: 1,
        }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px 20px",
          textAlign: "center",
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: "var(--font-libre-bodoni), Georgia, serif",
            color: "#FAF3DE",
            fontSize: "clamp(1.75rem, 6vw, 2.4rem)",
            letterSpacing: "0.02em",
            lineHeight: 1.1,
          }}
        >
          Calorie Club
        </p>
        <p
          style={{
            margin: "8px 0 0",
            color: "rgba(250, 243, 222, 0.96)",
            fontFamily: "var(--font-libre-franklin), Helvetica, sans-serif",
            fontSize: "0.95rem",
            fontWeight: 600,
            maxWidth: 280,
            textShadow: "0 1px 2px rgba(46, 44, 44, 0.35)",
          }}
        >
          Recipes, plans, and lists for the kitchen
        </p>
      </div>
    </section>
  );
}
