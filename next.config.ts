import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // RR-436: the build (= deploy) date, for the privacy notice's "Last updated" (src/lib/deploy-date.ts)
  env: { ZESTY_BUILD_DATE: new Date().toISOString() },
  async headers() {
    return [
      {
        // the admin and its API are private: never cached by a shared cache, never indexed, never framed
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        // RR-433: "Jobs worldwide" lists the companies' own openings (aggregated): never indexed (scripts/gates/radar-isolation-gate.mts)
        source: "/jobs-worldwide",
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
