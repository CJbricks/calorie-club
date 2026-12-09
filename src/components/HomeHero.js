/**
 * HomeHero.js
 * Full-bleed home hero with a Chakra Carousel of kitchen / grocery photos.
 * Title + subtitle stay over the slides (Mezzotint CF). A cream control
 * bar under the image holds thin prev/next arrows and round dots.
 */

"use client";

import { Carousel } from "@chakra-ui/react";
import Image from "next/image";

const SLIDES = [
  {
    src: "/hero-kitchen.jpg",
    alt: "A man and woman cooking together at a gas range in a warm kitchen",
    objectPosition: "38% 45%",
  },
  {
    src: "/hero-avocado.jpg",
    alt: "Half an avocado on a pink background",
    objectPosition: "50% 50%",
  },
  {
    src: "/carousel-shelves.jpg",
    alt: "Refrigerated store shelves stocked with beverages and food",
    objectPosition: "50% 40%",
  },
  {
    src: "/carousel-blurry.jpg",
    alt: "Blurry supermarket interior with bright lights and shelves",
    objectPosition: "50% 50%",
  },
  {
    src: "/carousel-aisle.jpg",
    alt: "Grocery store aisle lined with food products",
    objectPosition: "50% 45%",
  },
];

function ThinChevron({ dir = "left" }) {
  const points = dir === "left" ? "15,4 7,12 15,20" : "9,4 17,12 9,20";
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden focusable="false">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HomeHero() {
  return (
    <section className="home-hero" aria-label="Calorie Club">
      <Carousel.Root
        slideCount={SLIDES.length}
        loop
        allowMouseDrag
        autoplay={{ delay: 5500 }}
        spacing="0px"
        className="home-hero-carousel"
      >
        <div className="home-hero-media">
          <Carousel.ItemGroup className="home-hero-item-group">
            {SLIDES.map((slide, index) => (
              <Carousel.Item key={slide.src} index={index} className="home-hero-item">
                <Image
                  src={slide.src}
                  alt={slide.alt}
                  fill
                  priority={index === 0}
                  sizes="100vw"
                  className="home-hero-image"
                  style={{
                    objectFit: "cover",
                    objectPosition: slide.objectPosition,
                  }}
                />
              </Carousel.Item>
            ))}
          </Carousel.ItemGroup>

          <div className="home-hero-overlay" aria-hidden />

          <div className="home-hero-copy">
            <p className="home-hero-title">Calorie Club</p>
            <p className="home-hero-subtitle">
              For when they ask you what{"\u2019"}s for dinner.
            </p>
          </div>
        </div>

        <Carousel.Control className="home-hero-bar" aria-label="Photo carousel controls">
          <Carousel.PrevTrigger
            className="home-hero-arrow"
            aria-label="Previous photo"
          >
            <ThinChevron dir="left" />
          </Carousel.PrevTrigger>
          <Carousel.IndicatorGroup className="home-hero-dots">
            {SLIDES.map((slide, index) => (
              <Carousel.Indicator key={slide.src} index={index} />
            ))}
          </Carousel.IndicatorGroup>
          <Carousel.NextTrigger
            className="home-hero-arrow"
            aria-label="Next photo"
          >
            <ThinChevron dir="right" />
          </Carousel.NextTrigger>
        </Carousel.Control>
      </Carousel.Root>
    </section>
  );
}
