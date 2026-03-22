import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** Never ship with TS errors; dev overlay also reports these during `next dev`. */
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
