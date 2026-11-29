import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker production image only (set in the Dockerfile). Vercel and local
  // builds keep the default output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // File polling, only when NEXT_POLL_INTERVAL_MS is set. docker-compose.yml sets it,
  // because Docker Desktop's bind mounts don't deliver file events; plain
  // `npm run dev` leaves it unset and uses native file watching.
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
