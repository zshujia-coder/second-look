import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the server routes read the same static data files the browser reads, plus the scorer
  outputFileTracingIncludes: {
    "/api/**": ["./public/data/**", "./scorer/**"],
    "/home/**": ["./public/data/**", "./scorer/**"],
    "/brief/**": ["./public/data/**", "./scorer/**"],
  },
  outputFileTracingExcludes: {
    "*": ["./public/d/**", "./node_modules/@swc/core*/**", "./node_modules/typescript/**"],
  },
  async redirects() {
    return [
      { source: "/demo-docs", destination: "/demo-docs/index.html", permanent: false },
      { source: "/card", destination: "/card/index.html", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // public, read-only data: any origin may call it (the ChatGPT app widget included)
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type" },
        ],
      },
      {
        source: "/d/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
