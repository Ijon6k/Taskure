import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  // Tree-shake icon imports — reduces client bundle
  experimental: {
    optimizePackageImports: ["lucide-react", "@phosphor-icons/react"],
  },

  // Security headers added at Next.js level (complements Caddy)
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },

  async rewrites() {
    const apiPort = process.env.PORT_API || "4000";

    const envApi = process.env.NEXT_PUBLIC_API_URL;
    const rawApi = envApi && envApi.startsWith("http") ? envApi : `http://localhost:${apiPort}`;
    const targetApi = rawApi.endsWith("/api") ? rawApi : `${rawApi}/api`;

    return [
      {
        source: "/api/:path*",
        destination: `${targetApi}/:path*`,
      },
    ];
  },
};

export default nextConfig;
