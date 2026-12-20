import type { Metadata } from "next"

import { FleetCalendar } from "@/components/fleet-calendar"
import { NewReservationDialog } from "@/components/new-reservation-dialog"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Calendrier" }

export default function CalendrierPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Calendrier</PageTitle>
        <NewReservationDialog />
      </div>
      <FleetCalendar />
    </>
  )
}
