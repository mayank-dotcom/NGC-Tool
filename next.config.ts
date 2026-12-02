import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  output: isProd ? "export" : undefined,
  distDir: isProd ? "electron/next-out" : ".next",
  assetPrefix: isProd ? "./" : undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
