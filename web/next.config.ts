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
  async headers() {
    return [
      {
        source: "/d/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
