import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  outputFileTracingExcludes: {
    "/api/**": ["./public/books/**"],
  },
};

export default nextConfig;
