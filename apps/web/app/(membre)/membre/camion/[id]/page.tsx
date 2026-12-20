import type { Metadata } from "next"

import { TruckAction } from "@/components/membre/truck-action"

export const metadata: Metadata = { title: "Camion" }

export default async function MemberTruckPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TruckAction id={id} />
}
