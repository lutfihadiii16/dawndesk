import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dimatikan karena seluruh area /dashboard dinamis (cookies & Supabase Auth)
  // cacheComponents: true,
  // partialPrefetching: true,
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