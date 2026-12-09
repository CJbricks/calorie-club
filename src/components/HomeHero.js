/**
 * HomeHero.js
 * Full-bleed home hero sized like chamonixhouse.com: 1:1 on phones
 * (<750px) and 16:9 on tablet/desktop, with a ~90svh max so ultrawide
 * screens do not swallow the page. Cover-fit photo with a focal point on
 * the couple and a charcoal overlay for cream title/subtitle. Hero
 * title uses Mezzotint CF (same Typekit kit as the header wordmark);
 * other headings stay Libre Bodoni.
 */

"use client";

import Image from "next/image";
import { useState } from "react";

export function HomeHero() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      className="home-hero"
      aria-label="Calorie Club"
    >
      {!imgFailed ? (
        <Image
          src="/hero-kitchen.jpg"
          alt="A man and woman cooking together at a gas range in a warm kitchen"
          fill
          priority
          sizes="100vw"
          className="home-hero-image"
          style={{
            objectFit: "cover",
            // Couple sits left-of-center; keep both people + stove in frame.
            objectPosition: "38% 45%",
          }}
          onError={() => setImgFailed(true)}
        />
      ) : null}

      <div className="home-hero-overlay" aria-hidden />

      <div className="home-hero-copy">
        <p className="home-hero-title">Calorie Club</p>
        <p className="home-hero-subtitle">
          For when they ask you what{"\u2019"}s for dinner.
        </p>
      </div>
    </section>
  );
}
