/**
 * vitest.config.mjs
 * Unit-test runner for the pure helpers under src/lib.
 * The `@` alias matches jsconfig.json so tests import the same way the app does.
 */

import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.js"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
