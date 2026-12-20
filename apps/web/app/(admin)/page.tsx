import type { Metadata } from "next"

import { HomeOverview } from "@/components/home-overview"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Accueil" }

export default function AccueilPage() {
  return (
    <>
      <PageTitle>Accueil</PageTitle>
      <HomeOverview />
    </>
  )
}
