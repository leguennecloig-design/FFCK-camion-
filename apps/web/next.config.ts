import { networkInterfaces } from "node:os"

import type { NextConfig } from "next"

/** En développement, adresse de l'ordinateur sur le Wi-Fi, pour ouvrir l'app depuis un téléphone. */
const wifiAddress =
  process.env.NODE_ENV === "development"
    ? Object.values(networkInterfaces())
        .flat()
        .find((item) => item?.family === "IPv4" && !item.internal)?.address
    : undefined

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/ui"],
  ...(wifiAddress && {
    allowedDevOrigins: [wifiAddress],
    env: { NEXT_PUBLIC_WIFI_ADDRESS: wifiAddress },
  }),
}

export default nextConfig
