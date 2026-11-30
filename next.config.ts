import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only Next.js badge sits bottom-left by default, on top of the bottom nav bar.
  devIndicators: { position: "top-right" },
};

export default nextConfig;
