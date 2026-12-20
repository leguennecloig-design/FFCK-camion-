"use client"

import { ChevronRight, CircleAlert, Clock } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { cn } from "@workspace/ui/lib/utils"

import { useReservations } from "@/components/reservations-provider"
import { TeamLabel } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { getAlerts, type Alert } from "@/lib/alerts"
import { daysBetween, formatDate, formatPeriod } from "@/lib/format"
import { getBookings } from "@/lib/reservations"
import { truckModels, type Trip } from "@/lib/trucks"

function Figure({
  value,
  label,
  href,
  alert,
}: {
  value: number
  label: string
  href: string
  alert?: boolean
}) {
  return (
    <Link
      href={href}
      className="rounded-sm py-1 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={cn(
          "block text-4xl font-bold tracking-tight tabular-nums",
          alert && "text-status-alert"
        )}
      >
        {value}
      </span>
      <span className="mt-1 block text-[0.9375rem]">{label}</span>
    </Link>
  )
}

function Section({
  title,
  href,
  linkLabel,
  empty,
  children,
}: {
  title: string
  href?: string
  linkLabel?: string
  empty: string
  children: React.ReactNode[]
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {href && (
          <Link
            href={href}
            className="rounded-sm text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {linkLabel}
          </Link>
        )}
      </div>
      {children.length > 0 ? (
        <ul className="mt-2">{children}</ul>
      ) : (
        <p className="py-6 text-muted-foreground">{empty}</p>
      )}
    </section>
  )
}

function Item({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li className="border-b last:border-0">
      <Link
        href={href}
        className="group flex min-h-16 items-center gap-4 rounded-sm py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
        <ChevronRight
          aria-hidden
          className="ml-auto size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
        />
      </Link>
    </li>
  )
}

function AlertItem({ alert }: { alert: Alert }) {
  const urgent = alert.level === "urgent"
  const Icon = urgent ? CircleAlert : Clock
  return (
    <Item href={alert.href}>
      <Icon
        aria-label={urgent ? "Urgent" : "Bientôt"}
        className={cn(
          "size-5 shrink-0",
          urgent ? "text-status-alert" : "text-status-service"
        )}
      />
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-semibold">
          {alert.title}
        </span>
        <span className="block text-sm text-muted-foreground">
          {alert.detail}
        </span>
      </span>
    </Item>
  )
}

function returnLabel(today: string, trip: Trip) {
  const left = daysBetween(today, trip.to)
  if (left < 0) return `Retour en retard, prévu le ${formatDate(trip.to)}`
  if (left === 0) return "Retour prévu aujourd’hui"
  if (left === 1) return "Retour prévu demain"
  return `Retour prévu le ${formatDate(trip.to)}`
}

export function HomeOverview() {
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const today = useToday()
  if (!today) return null

  const alerts = getAlerts(trucks, getBookings(trucks, reservations), today)
  const pending = reservations
    .filter((item) => item.status === "en attente")
    .sort((a, b) => a.from.localeCompare(b.from))
  const out = trucks
    .flatMap((truck) => {
      const trip = truck.trips.find((candidate) => candidate.endKm === null)
      return trip ? [{ truck, trip }] : []
    })
    .sort((a, b) => a.trip.to.localeCompare(b.trip.to))
  const count = (status: string) =>
    trucks.filter((truck) => truck.status === status).length

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 border-y py-6 lg:grid-cols-4">
        <Figure
          value={count("disponible")}
          label={
            count("disponible") > 1
              ? "camions disponibles"
              : "camion disponible"
          }
          href="/camions"
        />
        <Figure
          value={count("pris")}
          label={count("pris") > 1 ? "camions pris" : "camion pris"}
          href="/carte"
        />
        <Figure
          value={count("maintenance")}
          label="en maintenance"
          href="/camions"
        />
        <Figure
          value={pending.length}
          label={
            pending.length > 1 ? "demandes en attente" : "demande en attente"
          }
          href="/reservations"
          alert={pending.length > 0}
        />
      </div>
      <div className="mt-8 grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        <Section title="À surveiller" empty="Rien à signaler.">
          {alerts.map((alert) => (
            <AlertItem key={alert.id} alert={alert} />
          ))}
        </Section>
        <div className="grid gap-10">
          <Section
            title="Demandes en attente"
            href="/reservations"
            linkLabel="Tout traiter"
            empty="Aucune demande à traiter."
          >
            {pending.map((item) => (
              <Item key={item.id} href="/reservations">
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-semibold">
                    {item.action} à {item.place}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {formatPeriod(item.from, item.to)}, {item.requester}
                  </span>
                  <span className="mt-1 block text-sm">
                    <TeamLabel team={item.team} />
                  </span>
                </span>
              </Item>
            ))}
          </Section>
          <Section
            title="Camions dehors"
            href="/carte"
            linkLabel="Voir la carte"
            empty="Tous les camions sont rentrés."
          >
            {out.map(({ truck, trip }) => (
              <Item key={truck.id} href={`/camions/${truck.id}`}>
                <Image
                  src={truckModels[truck.model].image}
                  alt=""
                  width={1418}
                  height={631}
                  sizes="88px"
                  className="h-auto w-22 shrink-0"
                />
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-semibold">
                    {truck.name}, {trip.place}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {trip.driver}, {trip.action.toLowerCase()}
                  </span>
                  <span className="block text-sm">
                    {returnLabel(today, trip)}
                  </span>
                </span>
              </Item>
            ))}
          </Section>
        </div>
      </div>
    </>
  )
}
