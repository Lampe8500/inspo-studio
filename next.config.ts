import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js-mærket nederst til venstre dækker appens egne knapper.
  devIndicators: false,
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
