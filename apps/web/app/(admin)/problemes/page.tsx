import type { Metadata } from "next"

import { IssueList } from "@/components/issue-list"
import { PageTitle } from "@/components/page-title"
import { ReportIssueDialog } from "@/components/report-issue-dialog"

export const metadata: Metadata = { title: "Problèmes techniques" }

export default function IssuesPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Problèmes techniques</PageTitle>
        <ReportIssueDialog />
      </div>
      <IssueList />
    </>
  )
}
