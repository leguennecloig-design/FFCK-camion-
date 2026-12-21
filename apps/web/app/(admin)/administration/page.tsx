import type { Metadata } from "next"

import { AdminSettings } from "@/components/admin-settings"
import { PageTitle } from "@/components/page-title"

export const metadata: Metadata = { title: "Administration" }

export default function AdministrationPage() {
  return (
    <>
      <PageTitle>Administration</PageTitle>
      <AdminSettings />
    </>
  )
}
