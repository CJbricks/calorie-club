/**
 * theme.js
 * Chakra UI v3 system for Calorie Club. Colors and type echo the warm
 * editorial look of chamonixhouse.com: cream paper, charcoal ink, and a
 * red-orange accent, with square buttons and soft 12px cards for photos.
 */

import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";

const config = defineConfig({
  theme: {
    tokens: {
      colors: {
        cream: { value: "#FAF3DE" },
        charcoal: { value: "#2E2C2C" },
        accent: { value: "#EB4622" },
        danger: { value: "#B92F2D" },
        inputBg: { value: "#F7F7F7" },
        borderSoft: { value: "rgba(46, 44, 44, 0.15)" },
        white: { value: "#FFFFFF" },
      },
      fonts: {
        heading: { value: "var(--font-libre-bodoni), Georgia, serif" },
        body: { value: "var(--font-libre-franklin), Helvetica, sans-serif" },
      },
      radii: {
        card: { value: "12px" },
        none: { value: "0" },
      },
    },
    semanticTokens: {
      colors: {
        bg: { value: "{colors.cream}" },
        fg: { value: "{colors.charcoal}" },
        brand: { value: "{colors.accent}" },
      },
    },
  },
  globalCss: {
    "html, body": {
      margin: 0,
      minHeight: "100%",
      background: "#FAF3DE",
      color: "#2E2C2C",
      fontFamily: "var(--font-libre-franklin), Helvetica, sans-serif",
      WebkitTapHighlightColor: "transparent",
    },
    "*": {
      boxSizing: "border-box",
    },
    "button, input, textarea, select": {
      fontFamily: "inherit",
    },
  },
});

export const system = createSystem(defaultConfig, config);
