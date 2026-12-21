import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `next build` renders the homepage, which waits out the price feed's
  // per-minute limit. The default of 60 seconds is too short for that.
  staticPageGenerationTimeout: 300,
};

export default nextConfig;
