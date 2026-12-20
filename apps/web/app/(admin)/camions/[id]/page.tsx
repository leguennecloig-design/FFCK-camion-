import type { Metadata } from "next"

import { TruckDetail } from "@/components/truck-detail"

export const metadata: Metadata = { title: "Fiche camion" }

export default async function TruckPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TruckDetail id={id} />
}
