import type { Metadata } from "next"

import { FleetMapView } from "@/components/fleet-map-view"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Carte" }

export default function CartePage() {
  return (
    <>
      <PageTitle>Carte</PageTitle>
      <FleetMapView />
    </>
  )
}
