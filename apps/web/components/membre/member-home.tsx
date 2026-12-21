"use client"

import { CalendarPlus, MapPin, ScanLine } from "lucide-react"
import Link from "next/link"

import { Button } from "@workspace/ui/components/button"

import { CancelReservation } from "@/components/cancel-reservation"
import { DateTile } from "@/components/date-tile"
import { LicensePlate } from "@/components/license-plate"
import { useReservations } from "@/components/reservations-provider"
import { ToneBadge, type Tone } from "@/components/status-badge"
import { TruckStage } from "@/components/truck-stage"
import { useTrucks } from "@/components/trucks-provider"
import { useMember } from "@/hooks/use-member"
import { useToday } from "@/hooks/use-today"
import { daysBetween, formatDate, formatList, formatPeriod } from "@/lib/format"
import {
  findReservationTrip,
  type Reservation,
  type ReservationStatus,
} from "@/lib/reservations"
import { tripTitle, truckModels, type Truck } from "@/lib/trucks"

const statusLook: Record<ReservationStatus, { label: string; tone: Tone }> = {
  "en attente": { label: "En attente", tone: "orange" },
  acceptée: { label: "Acceptée", tone: "green" },
  refusée: { label: "Refusée", tone: "red" },
}

function when(today: string, date: string) {
  const days = daysBetween(today, date)
  if (days <= 0) return "aujourd’hui"
  if (days === 1) return "demain"
  return `dans ${days} jours`
}

function BigAction({
  href,
  icon: Icon,
  children,
  variant = "default",
}: {
  href: string
  icon: typeof ScanLine
  children: React.ReactNode
  variant?: "default" | "outline"
}) {
  return (
    <Button
      nativeButton={false}
      variant={variant}
      className="h-13 w-full gap-2.5 rounded-xl text-base font-semibold"
      render={<Link href={href} />}
    >
      <Icon aria-hidden className="size-5" />
      {children}
    </Button>
  )
}

/** Grande carte du camion qui compte pour le membre en ce moment. */
function TruckHero({
  truck,
  eyebrow,
  title,
  lines,
  moving,
  action,
}: {
  truck: Truck
  eyebrow: string
  title: string
  lines: React.ReactNode
  moving: boolean
  action: React.ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-[0_20px_40px_-28px_rgb(16_32_64/0.5)]">
      <TruckStage
        model={truck.model}
        moving={moving}
        className="h-40 px-10 pt-6"
        sizes="400px"
      />
      <div className="grid gap-4 p-5">
        <div>
          <p className="text-sm font-medium text-primary">{eyebrow}</p>
          <h2 className="mt-0.5 text-2xl font-bold tracking-tight">{title}</h2>
          <div className="mt-2 grid gap-1 text-[0.9375rem] text-muted-foreground">
            {lines}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <LicensePlate value={truck.plate} />
          <span className="text-sm text-muted-foreground">
            {truckModels[truck.model].label}
          </span>
        </div>
        {action}
      </div>
    </section>
  )
}

export function MemberHome() {
  const today = useToday()
  const member = useMember()
  const { trucks, trailers } = useTrucks()
  const { reservations } = useReservations()
  if (!today) return null

  const mine = reservations
    .filter((item) => item.email === member.email)
    .sort((a, b) => a.from.localeCompare(b.from))
  const current = trucks.find((truck) =>
    truck.trips.some(
      (trip) => trip.endKm === null && trip.driverEmail === member.email
    )
  )
  const currentTrip = current?.trips.find((trip) => trip.endKm === null)
  // Les camions d'une réservation qui n'ont pas encore été pris.
  const trucksToTake = (item: Reservation) =>
    trucks.filter(
      (truck) =>
        item.truckIds.includes(truck.id) && !findReservationTrip(truck, item)
    )
  const next = mine.find(
    (item) =>
      item.status === "acceptée" &&
      item.to >= today &&
      trucksToTake(item).length > 0
  )
  const nextTrucks = next ? trucksToTake(next) : []
  const nextTrailers = trailers.filter(({ id }) =>
    next?.trailerIds.includes(id)
  )
  const firstName = member.name.split(" ")[0]

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
        Bonjour {firstName}
      </h1>

      <div className="mt-5">
        {current && currentTrip ? (
          <TruckHero
            truck={current}
            moving
            eyebrow="Tu as un camion"
            title={current.name}
            lines={
              <>
                <span className="flex items-center gap-1.5">
                  <MapPin aria-hidden className="size-4" />
                  {tripTitle(currentTrip)}
                </span>
                <span>Retour prévu le {formatDate(currentTrip.to)}</span>
              </>
            }
            action={
              <BigAction href={`/membre/camion/${current.id}`} icon={ScanLine}>
                Rendre le camion
              </BigAction>
            }
          />
        ) : next && nextTrucks[0] ? (
          <TruckHero
            truck={nextTrucks[0]}
            moving={false}
            eyebrow={`${nextTrucks.length > 1 ? "Tes prochains camions" : "Ton prochain camion"}, ${when(today, next.from)}`}
            title={formatList(nextTrucks.map(({ name }) => name))}
            lines={
              <>
                <span className="flex items-center gap-1.5">
                  <MapPin aria-hidden className="size-4" />
                  {next.action} à {next.place}
                </span>
                <span>
                  {formatPeriod(next.from, next.to)}
                  {nextTrailers.length > 0 &&
                    `, avec ${formatList(nextTrailers.map(({ name }) => name.toLowerCase()))}`}
                </span>
              </>
            }
            action={
              <>
                <BigAction href="/membre/scanner" icon={ScanLine}>
                  Scanner le QR code
                </BigAction>
              </>
            }
          />
        ) : (
          <section className="rounded-2xl border bg-stage p-6 text-center">
            <h2 className="text-lg font-bold">Aucun camion prévu</h2>
            <div className="mt-4">
              <BigAction href="/membre/demande" icon={CalendarPlus}>
                Demander un camion
              </BigAction>
            </div>
          </section>
        )}
      </div>

      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold tracking-tight">Mes demandes</h2>
          <Link
            href="/membre/demande"
            className="rounded-sm text-sm font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Nouvelle demande
          </Link>
        </div>
        {mine.length === 0 ? (
          <p className="py-6 text-muted-foreground">
            Tu n’as encore rien demandé.
          </p>
        ) : (
          <ul className="mt-2">
            {mine.map((item, index) => {
              const look = statusLook[item.status]
              const given = trucks.filter(({ id }) =>
                item.truckIds.includes(id)
              )
              return (
                <li
                  key={item.id}
                  className="flex gap-3.5 border-b py-3.5 last:border-0 motion-safe:animate-fade-up"
                  style={{ animationDelay: `${150 + index * 60}ms` }}
                >
                  <DateTile
                    date={item.from}
                    team={item.team}
                    muted={item.status === "refusée"}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[0.9375rem] leading-snug font-semibold">
                        {item.action} à {item.place}
                      </p>
                      <ToneBadge tone={look.tone}>{look.label}</ToneBadge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {formatPeriod(item.from, item.to)}
                      {item.status === "acceptée"
                        ? given.length > 0 &&
                          `, ${formatList(given.map(({ name }) => name))}`
                        : item.truckCount > 1 && `, ${item.truckCount} camions`}
                    </p>
                    {item.refusalReason && (
                      <p className="mt-1.5 rounded-md bg-muted px-2.5 py-1.5 text-sm">
                        {item.refusalReason}
                      </p>
                    )}
                    <CancelReservation
                      reservation={item}
                      className="mt-2.5 h-11 px-4"
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
