import type { Metadata } from "next"

import { Scanner } from "@/components/membre/scanner"

export const metadata: Metadata = { title: "Scanner" }

export default function ScannerPage() {
  return <Scanner />
}
