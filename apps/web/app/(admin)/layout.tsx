import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@workspace/ui/components/sidebar"

import { AdminSidebar } from "@/components/admin-sidebar"
import { AppLogo } from "@/components/app-logo"
import { ReservationsProvider } from "@/components/reservations-provider"
import { TrucksProvider } from "@/components/trucks-provider"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <TrucksProvider>
      <ReservationsProvider>
        <SidebarProvider>
          <AdminSidebar />
          <SidebarInset className="min-w-0">
            <header className="flex h-14 items-center gap-2 border-b px-3 md:hidden">
              <SidebarTrigger className="size-11" />
              <AppLogo />
            </header>
            <div className="flex-1 px-5 py-6 md:px-10 md:py-9">{children}</div>
          </SidebarInset>
        </SidebarProvider>
      </ReservationsProvider>
    </TrucksProvider>
  )
}
