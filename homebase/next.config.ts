import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      // Only the Tailwind entry: an unconditioned "*.css" also hits next/font's generated CSS and breaks the Vercel build.
      "*.css": {
        condition: { all: [{ not: "foreign" }, { path: /globals\.css$/ }] },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
