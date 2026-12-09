/**
 * next.config.mjs
 * Next.js settings for Calorie Club.
 * Dev and build both use webpack (not Turbopack) so Emotion/Chakra style
 * tags stay in a stable order and the page hydrates cleanly.
 * `agentRules: false` stops Next from writing an AGENTS.md on its own.
 * Permanent redirect from the old Vercel production host to calorieclub.app
 * (preview hosts and localhost are untouched).
 */

const nextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ["@chakra-ui/react"],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "calorie-club-plum.vercel.app" }],
        destination: "https://calorieclub.app/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
