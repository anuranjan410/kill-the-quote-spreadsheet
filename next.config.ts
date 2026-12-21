import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Supplier files are read at runtime through a computed path, which tracing cannot see. Ship them with every route.
  outputFileTracingIncludes: {
    "/*": ["./data/supplier_documents/**/*"],
    "/api/**/*": ["./data/supplier_documents/**/*"],
  },
  experimental: {
    // The Tailwind Turbopack loader kept serving stale CSS from the dev cache after edits.
    turbopackFileSystemCacheForDev: false,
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
