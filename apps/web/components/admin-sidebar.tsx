"use client"

import {
  CalendarDays,
  ChartColumn,
  ClipboardList,
  History,
  House,
  LogOut,
  Map,
  Settings,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@workspace/ui/components/sidebar"

import { AppLogo } from "@/components/app-logo"
import { useReservations } from "@/components/reservations-provider"
import { useTrucks } from "@/components/trucks-provider"
import { usePerson } from "@/hooks/use-access"
import { forgetMember } from "@/hooks/use-member"
import { canManage, canOpen, homeFor, profiles } from "@/lib/access"
import { initials } from "@/lib/member"

type NavItem = { href: string; label: string; icon: LucideIcon }

const planning: NavItem[] = [
  { href: "/", label: "Accueil", icon: House },
  { href: "/reservations", label: "Réservations", icon: ClipboardList },
  { href: "/calendrier", label: "Calendrier", icon: CalendarDays },
  { href: "/carte", label: "Carte", icon: Map },
]

const admin: NavItem[] = [
  { href: "/historique", label: "Historique", icon: History },
  { href: "/administration", label: "Administration", icon: Settings },
]

const fleet: NavItem[] = [
  { href: "/camions", label: "Camions", icon: Truck },
  { href: "/problemes", label: "Problèmes techniques", icon: TriangleAlert },
  { href: "/statistiques", label: "Statistiques", icon: ChartColumn },
]

function NavList({ items }: { items: NavItem[] }) {
  const pathname = usePathname()
  const person = usePerson()
  const { setOpenMobile } = useSidebar()
  const { reservations } = useReservations()
  const { trucks } = useTrucks()
  /** Ce qui attend une réponse de l'admin, affiché en pastille. */
  const badges: Record<string, { count: number; label: string }> = {
    "/reservations": {
      count: reservations.filter(({ status }) => status === "en attente")
        .length,
      label: "en attente",
    },
    "/problemes": {
      count: trucks
        .flatMap(({ issues }) => issues)
        .filter(({ status }) => status === "ouvert").length,
      label: "à traiter",
    },
  }

  if (!person) return null
  const manager = canManage(person.profile)
  const allowed = items.filter(({ href }) => canOpen(person.profile, href))

  return (
    <SidebarMenu className="gap-1">
      {allowed.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`)
        const badge = manager ? badges[href] : undefined

        return (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              isActive={active}
              className="h-11 gap-3 px-3 text-[0.9375rem] font-medium transition-colors duration-200 md:h-10 data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground data-active:motion-safe:animate-nav-in [&_svg]:size-[1.125rem]"
              render={
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpenMobile(false)}
                />
              }
            >
              <Icon
                strokeWidth={1.75}
                aria-hidden
                className="transition-transform duration-200 group-hover/menu-button:scale-110 motion-reduce:transition-none"
              />
              <span className="transition-transform duration-200 group-hover/menu-button:translate-x-0.5 motion-reduce:transition-none">
                {label}
              </span>
            </SidebarMenuButton>
            {badge && badge.count > 0 && (
              <SidebarMenuBadge className="top-1/2! right-3 -translate-y-1/2 bg-primary text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:bg-white peer-data-active/menu-button:text-primary">
                {badge.count}
                <span className="sr-only"> {badge.label}</span>
              </SidebarMenuBadge>
            )}
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}

/** Qui est identifié sur cet appareil, avec la déconnexion. */
function Account() {
  const router = useRouter()
  const person = usePerson()
  if (!person) return null

  return (
    <div className="mx-1 flex items-center gap-3 border-t pt-4">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
      >
        {initials(person.name)}
      </span>
      <div className="min-w-0 flex-1 text-sm leading-tight">
        <p className="truncate font-semibold">{person.name}</p>
        <p className="truncate text-muted-foreground">
          {profiles[person.profile].label}
        </p>
      </div>
      <button
        type="button"
        aria-label="Se déconnecter"
        title="Se déconnecter"
        onClick={() => {
          forgetMember()
          router.replace("/")
        }}
        className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <LogOut aria-hidden className="size-[1.125rem]" strokeWidth={1.75} />
      </button>
    </div>
  )
}

export function AdminSidebar() {
  const { setOpenMobile } = useSidebar()
  const person = usePerson()
  if (!person) return null
  const manager = canManage(person.profile)

  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-6 pb-5">
        <Link
          href={homeFor(person.profile)}
          onClick={() => setOpenMobile(false)}
          className="w-fit rounded-lg p-1 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <AppLogo />
        </Link>
      </SidebarHeader>
      <SidebarContent
        role="navigation"
        aria-label="Navigation principale"
        className="gap-5 px-1"
      >
        <SidebarGroup>
          <SidebarGroupContent>
            <NavList items={planning} />
          </SidebarGroupContent>
        </SidebarGroup>
        {manager && (
          <SidebarGroup>
            <SidebarGroupLabel className="px-3 font-semibold tracking-wide uppercase">
              Flotte
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <NavList items={fleet} />
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="gap-3 px-3 pb-5">
        {manager && <NavList items={admin} />}
        <Account />
      </SidebarFooter>
    </Sidebar>
  )
}
