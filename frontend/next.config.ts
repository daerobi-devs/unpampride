import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "s3.daeroom.my.id",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "apiv1.daeroom.my.id",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
