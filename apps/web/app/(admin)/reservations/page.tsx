import type { Metadata } from "next"

import { NewReservationDialog } from "@/components/new-reservation-dialog"
import { PageTitle } from "@/components/page-title"
import { ReservationList } from "@/components/reservation-list"

export const metadata: Metadata = { title: "Réservations et demandes" }

export default function ReservationsPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Réservations et demandes</PageTitle>
        <NewReservationDialog />
      </div>
      <ReservationList />
    </>
  )
}
