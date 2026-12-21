import type { Metadata, Viewport } from "next"
import { Hanken_Grotesk } from "next/font/google"

import "@workspace/ui/globals.css"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import { DataGate } from "@/components/data-gate"
import { ReservationsProvider } from "@/components/reservations-provider"
import { SettingsProvider } from "@/components/settings-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { TrucksProvider } from "@/components/trucks-provider"

const fontSans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans" })

export const viewport: Viewport = {
  themeColor: "#1d3e94",
  viewportFit: "cover",
}

export const metadata: Metadata = {
  title: { default: "FFCK Camions", template: "%s · FFCK Camions" },
  description: "Gestion des camions de la FFCK",
  appleWebApp: { capable: true, title: "Camions" },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={cn("font-sans antialiased", fontSans.variable)}
    >
      <body>
        <ThemeProvider forcedTheme="light">
          <TooltipProvider>
            {/* Données partagées par l'espace admin et l'espace membre. */}
            <DataGate>
              <TrucksProvider>
                <ReservationsProvider>
                  <SettingsProvider>{children}</SettingsProvider>
                </ReservationsProvider>
              </TrucksProvider>
            </DataGate>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
