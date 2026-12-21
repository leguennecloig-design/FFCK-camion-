import type { Metadata } from "next"

import { HistoryList } from "@/components/history-list"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Historique" }

export default function HistoriquePage() {
  return (
    <>
      <PageTitle>Historique</PageTitle>
      <HistoryList />
    </>
  )
}
