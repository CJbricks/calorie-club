/**
 * next.config.mjs
 * Next.js settings for Calorie Club.
 * Dev and build both use webpack (not Turbopack) so Emotion/Chakra style
 * tags stay in a stable order and the page hydrates cleanly.
 * `agentRules: false` stops Next from writing an AGENTS.md on its own.
 */

const nextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ["@chakra-ui/react"],
  },
};

export default nextConfig;
