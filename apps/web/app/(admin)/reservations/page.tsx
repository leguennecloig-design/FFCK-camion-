import type { Metadata } from "next"

import { PageTitle } from "@/components/page-title"
import { ReservationList } from "@/components/reservation-list"

export const metadata: Metadata = { title: "Réservations et demandes" }

export default function ReservationsPage() {
  return (
    <>
      <PageTitle>Réservations et demandes</PageTitle>
      <ReservationList />
    </>
  )
}
