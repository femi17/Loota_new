import type { NextConfig } from "next";
import { isXmasSeason } from "./src/lib/xmas";

const nextConfig: NextConfig = {
  /* config options here */
  // The build this is (Vercel's commit): an open broadcast reloads itself when a newer one is live (/api/version)
  // …and whether it was built in the Christmas season (the logo's Santa hat: src/lib/xmas.ts)
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? "dev", NEXT_PUBLIC_XMAS: isXmasSeason(Date.now()) ? "1" : "" },
  cacheComponents: true,
  partialPrefetching: true,
  // Next.js reminds coding agents (in `next dev`) only about security upgrades (its default, set by `next upgrade`)
  experimental: { agentUpgrade: "security" },
  // Browsers still ask for /favicon.ico on their own: the app's icon (src/app/icon.png) answers.
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.png" }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
