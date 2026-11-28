import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker production image only (set in the Dockerfile). Vercel and local
  // builds keep the default output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Opt-in file polling for Docker on macOS/Windows when hot reload misses
  // changes (e.g. NEXT_POLL_INTERVAL_MS=1000). Off by default: polling is slow.
  watchOptions: process.env.NEXT_POLL_INTERVAL_MS
    ? { pollIntervalMs: Number(process.env.NEXT_POLL_INTERVAL_MS) }
    : undefined,
  cacheComponents: true,
  partialPrefetching: true,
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
