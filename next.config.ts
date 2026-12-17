import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Quest photos are shrunk on the phone (~150–400 KB) before upload; leave headroom over the 1 MB default.
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
    // Tabs in the dock are fully prefetched; keep those copies 30 s so a tap is instant but never shows old data for long.
    // (Realtime pings and window focus refresh the open screen on top of this.)
    staleTimes: { dynamic: 0, static: 30 },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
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
