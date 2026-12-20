import type { Metadata } from "next"

import { FleetStatistics } from "@/components/fleet-statistics"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Statistiques" }

export default function StatistiquesPage() {
  return (
    <>
      <PageTitle>Statistiques</PageTitle>
      <FleetStatistics />
    </>
  )
}
