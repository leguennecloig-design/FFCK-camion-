import type { Metadata } from "next"

import { FleetCalendar } from "@/components/fleet-calendar"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Calendrier" }

export default function CalendrierPage() {
  return (
    <>
      <PageTitle>Calendrier</PageTitle>
      <FleetCalendar />
    </>
  )
}
