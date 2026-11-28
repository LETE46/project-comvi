import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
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

  allowedDevOrigins: ["26.194.181.126"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "profile.line-scdn.net" },
    ],
  },

    async rewrites() {
    return [
      {
        source: "/api-proxy/:path*",
        destination: `${process.env.API_PROXY_TARGET ?? "https://api-ie.chronotechx.com"}/:path*`,
      },
    ];
  },
  
};



export default nextConfig;