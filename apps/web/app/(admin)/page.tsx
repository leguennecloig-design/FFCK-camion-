import type { Metadata } from "next"

import { HomeOverview } from "@/components/home-overview"
import { NewReservationDialog } from "@/components/new-reservation-dialog"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Accueil" }

export default function AccueilPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Accueil</PageTitle>
        <NewReservationDialog />
      </div>
      <HomeOverview />
    </>
  )
}
