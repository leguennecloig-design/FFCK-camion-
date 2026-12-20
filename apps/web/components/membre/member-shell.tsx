"use client"

import { CalendarPlus, House, ScanLine } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@workspace/ui/lib/utils"

import { AppLogo } from "@/components/app-logo"
import { PageTransition } from "@/components/page-transition"
import { currentMember, initials } from "@/lib/member"

const tabs = [
  { href: "/membre", label: "Accueil", icon: House },
  { href: "/membre/scanner", label: "Scanner", icon: ScanLine },
  { href: "/membre/demande", label: "Demander", icon: CalendarPlus },
]

/** Cadre de l'espace membre, pensé pour le téléphone : en-tête léger et onglets en bas, à portée de pouce. */
export function MemberShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur">
        <Link
          href="/membre"
          className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <AppLogo />
        </Link>
        <span
          aria-label={currentMember.name}
          className="flex size-9 items-center justify-center rounded-full bg-stage text-sm font-bold text-primary"
        >
          {initials(currentMember.name)}
        </span>
      </header>

      <main className="flex-1 px-4 pt-5 pb-28">
        <PageTransition>{children}</PageTransition>
      </main>

      <nav
        aria-label="Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <ul className="mx-auto grid h-16 max-w-md grid-cols-3">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/membre" ? pathname === href : pathname.startsWith(href)
            const scan = href === "/membre/scanner"
            return (
              <li key={href} className="flex">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex flex-1 flex-col items-center justify-center gap-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {scan ? (
                    <span className="-mt-7 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_24px_-10px_var(--primary)] ring-4 ring-background transition-transform duration-200 group-active:scale-95">
                      <Icon aria-hidden className="size-6" />
                    </span>
                  ) : (
                    <Icon
                      aria-hidden
                      strokeWidth={active ? 2.25 : 1.75}
                      className="size-6 transition-transform duration-200 group-active:scale-90"
                    />
                  )}
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
