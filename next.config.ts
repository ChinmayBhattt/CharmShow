import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.youtube.com https://s.ytimg.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://image.tmdb.org https://s4.anilist.co https://cdn.myanimelist.net https://static.tvmaze.com https://i.ytimg.com https://archive.org https://*.archive.org https://sgp.cloud.appwrite.io https://*.appwrite.io https://image.mux.com https://*.cloudflarestream.com",
      "media-src 'self' blob: https://archive.org https://*.archive.org https://stream.mux.com https://*.mux.com https://*.cloudflarestream.com https://test-streams.mux.dev https://commondatastorage.googleapis.com",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://archive.org",
      "connect-src 'self' https://sgp.cloud.appwrite.io wss://sgp.cloud.appwrite.io https://*.appwrite.io https://archive.org https://*.archive.org https://stream.mux.com https://*.mux.com https://*.cloudflarestream.com https://test-streams.mux.dev",
      "font-src 'self' data:",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "s4.anilist.co" },
      { protocol: "https", hostname: "cdn.myanimelist.net" },
      { protocol: "https", hostname: "static.tvmaze.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "archive.org" },
      { protocol: "https", hostname: "**.archive.org" },
      { protocol: "https", hostname: "sgp.cloud.appwrite.io" },
      { protocol: "https", hostname: "image.mux.com" },
      { protocol: "https", hostname: "**.cloudflarestream.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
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
