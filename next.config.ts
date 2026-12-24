import type { NextConfig } from "next";
import { site } from "./content/site";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // On the live site every link, QR code and email uses the real domain. Previews and local runs use their own address.
  env: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_ENV === "production" ? site.url : ""),
  },
  async redirects() {
    return [
      // The Travel tab was retired; old links land on The Day (venues, parking, directions).
      { source: "/travel", destination: "/the-day", permanent: false },
      // Old vercel.app links (pages only, not /api, which the keep-alive cron uses) move to the real domain.
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: site.oldHost }],
        destination: `${site.url}/:path`,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
