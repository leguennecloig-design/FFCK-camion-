import type { Metadata } from "next"

import { TruckList } from "@/components/truck-list"

export const metadata: Metadata = { title: "Camions" }

export default function CamionsPage() {
  return <TruckList />
}
