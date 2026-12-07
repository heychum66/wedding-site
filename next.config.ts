import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The Travel tab was retired; old links land on The Day (venues, parking, directions).
  async redirects() {
    return [{ source: "/travel", destination: "/the-day", permanent: false }];
  },
};

export default nextConfig;
