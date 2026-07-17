import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.CRAFTY_SKIP_STANDALONE === "1" ? {} : { output: "standalone" as const }),
  poweredByHeader: false,
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: process.env.CRAFTY_SKIP_NEXT_TYPECHECK === "1",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
      },
    ],
  },
  experimental: {
    typedEnv: true,
    cpus: 2,
    webpackBuildWorker: false,
    workerThreads: false,
  },
};

export default nextConfig;
