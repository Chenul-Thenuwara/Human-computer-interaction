import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Models, surfaces and pictures stay in the visitor's browser for a week instead of being checked on every visit
  headers: async () => [{
    source: "/library/:folder(models|models-4k|materials|thumbs|sky)/:file*",
    headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=31536000" }],
  }],
  images: {
    // Sharp on 4K screens, while phones still get small copies
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2560, 3840],
    qualities: [75, 85],
    // Photos rarely change, so each size is only made once a month
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
      },
    ],
  },
};

export default nextConfig;
