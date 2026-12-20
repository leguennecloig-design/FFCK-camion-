import type { Metadata } from "next"

import { RequestForm } from "@/components/membre/request-form"

export const metadata: Metadata = { title: "Demander un camion" }

export default function RequestPage() {
  return <RequestForm />
}
