/**
 * PageHero.js
 * Shorter Chamonix-style page banner for Recipe Book, Meal Plan,
 * Shopping List, Settings, and Add/Edit. Mezzotint CF title + cream
 * subtitle over a full-bleed photo. Shopping List uses the avocado
 * photo with a stronger scrim for pink-background contrast.
 */

"use client";

import Image from "next/image";
import { useState } from "react";

export function PageHero({
  title,
  subtitle,
  imageSrc = "/hero-kitchen.jpg",
  imageAlt = "",
  objectPosition = "50% 45%",
  overlay = "default", // default | avocado
  priority = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className={`page-hero page-hero--${overlay}`} aria-label={title}>
      {!imgFailed ? (
        <Image
          src={imageSrc}
          alt={imageAlt}
          fill
          priority={priority}
          sizes="100vw"
          className="page-hero-image"
          style={{
            objectFit: "cover",
            objectPosition,
          }}
          onError={() => setImgFailed(true)}
        />
      ) : null}

      <div className="page-hero-overlay" aria-hidden />

      <div className="page-hero-copy">
        <h1 className="page-hero-title">{title}</h1>
        {subtitle ? <p className="page-hero-subtitle">{subtitle}</p> : null}
      </div>
    </section>
  );
}
