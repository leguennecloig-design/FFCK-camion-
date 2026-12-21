"use client"

import { ChevronRight, CircleAlert, Wrench } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { cn } from "@workspace/ui/lib/utils"

import { DateTile } from "@/components/date-tile"
import { ShortList } from "@/components/disclosure"
import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { getAlerts, type Alert } from "@/lib/alerts"
import { addDays, daysBetween, formatDate } from "@/lib/format"
import { getBookings, getDayLoad, type Booking } from "@/lib/reservations"
import {
  truckModels,
  type Trip,
  type Truck,
  type TruckStatus,
} from "@/lib/trucks"

const longDate = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
})
const shortWeekday = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  timeZone: "UTC",
})

function returnLabel(today: string, trip: Trip) {
  const left = daysBetween(today, trip.to)
  if (left < 0) return "Retour en retard"
  if (left === 0) return "Retour aujourd’hui"
  if (left === 1) return "Retour demain"
  return `Retour dans ${left} jours`
}

/** Où est le camion et pourquoi, en deux lignes courtes. */
function describe(truck: Truck, today: string) {
  const trip = truck.trips.find((candidate) => candidate.endKm === null)
  if (trip) return [trip.place ?? trip.action, returnLabel(today, trip)]
  const downtime = truck.downtimes.find(
    ({ from, to }) => from <= today && to >= today
  )
  return [truck.position ?? "Position inconnue", downtime?.reason]
}

const zones: {
  status: TruckStatus
  one: string
  many: string
  dot: string
}[] = [
  {
    status: "disponible",
    one: "disponible",
    many: "disponibles",
    dot: "bg-status-available",
  },
  {
    status: "pris",
    one: "sur la route",
    many: "sur la route",
    dot: "bg-status-taken",
  },
  {
    status: "maintenance",
    one: "en maintenance",
    many: "en maintenance",
    dot: "bg-status-service",
  },
]

/** Toute la flotte alignée sur une route, rangée par état. */
function FleetScene({ trucks, today }: { trucks: Truck[]; today: string }) {
  return (
    <section
      aria-label="La flotte aujourd’hui"
      className="relative mt-6 overflow-x-auto rounded-xl border"
    >
      <div className="flex" style={{ minWidth: `${trucks.length * 10}rem` }}>
        {zones.map(({ status, one, many, dot }) => {
          const here = trucks.filter((truck) => truck.status === status)
          if (here.length === 0) return null
          return (
            <div
              key={status}
              className="min-w-0 border-l border-background first:border-l-0"
              style={{ flex: `${here.length} 0 0` }}
            >
              <h2 className="flex h-20 items-center gap-2.5 bg-stage px-4 whitespace-nowrap">
                <span className="text-4xl font-bold tracking-tight tabular-nums">
                  {here.length}
                </span>
                <span className="flex items-center gap-1.5 text-[0.9375rem] font-medium">
                  <span
                    aria-hidden
                    className={cn("size-2.5 rounded-full", dot)}
                  />
                  {here.length > 1 ? many : one}
                </span>
              </h2>
              <ul className="flex">
                {here.map((truck) => {
                  const [place, note] = describe(truck, today)
                  const moving = status === "pris"
                  const order = trucks.indexOf(truck)
                  return (
                    <li key={truck.id} className="min-w-0 flex-1">
                      <Link
                        href={`/camions/${truck.id}`}
                        className="group block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      >
                        <span className="scene-3d relative flex h-28 items-end justify-center overflow-hidden bg-stage px-2">
                          <span
                            aria-hidden
                            className="road-3d"
                            data-moving={moving || undefined}
                          />
                          <span
                            className="relative w-full max-w-48 motion-safe:animate-drive-in"
                            style={{ animationDelay: `${150 + order * 90}ms` }}
                          >
                            <span
                              aria-hidden
                              className="truck-shadow bottom-1"
                            />
                            <Image
                              src={truckModels[truck.model].image}
                              alt=""
                              width={1418}
                              height={631}
                              sizes="200px"
                              loading="eager"
                              className={cn(
                                "relative h-auto w-full pb-2 transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none",
                                moving && "motion-safe:animate-bob"
                              )}
                            />
                          </span>
                          {status === "maintenance" && (
                            <Wrench
                              aria-hidden
                              className="absolute top-2.5 right-2.5 size-4 text-status-service"
                            />
                          )}
                        </span>
                        <span className="block px-4 py-3.5">
                          <span className="block truncate text-[0.9375rem] font-bold tracking-tight group-hover:text-primary">
                            {truck.name}
                          </span>
                          <span className="block truncate text-sm text-muted-foreground">
                            {place}
                          </span>
                          {note && (
                            <span className="block truncate text-sm font-medium">
                              {note}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}

const DAYS_AHEAD = 14

/** Une barre par jour : plus elle est haute, plus il reste de camions. */
function Availability({
  trucks,
  bookings,
  today,
}: {
  trucks: Truck[]
  bookings: Booking[]
  today: string
}) {
  const loads = Array.from({ length: DAYS_AHEAD }, (_, index) =>
    getDayLoad(trucks, bookings, addDays(today, index))
  )

  return (
    <section>
      <SectionTitle href="/calendrier" linkLabel="Voir le calendrier">
        Camions libres, {DAYS_AHEAD} prochains jours
      </SectionTitle>
      <ol className="mt-4 flex gap-1 sm:gap-2">
        {loads.map(({ date, free, pending, overloaded }, index) => (
          <li
            key={date}
            title={`${formatDate(date)} : ${free} libre${free > 1 ? "s" : ""}, ${pending} en attente`}
            className="min-w-0 flex-1 text-center"
          >
            <div className="flex h-24 flex-col items-center justify-end border-b border-road">
              <span
                className={cn(
                  "pb-1 text-sm font-bold tabular-nums",
                  overloaded && "text-status-alert"
                )}
              >
                {free}
                {overloaded && (
                  <span className="sr-only">, pas assez de camions</span>
                )}
              </span>
              <div
                aria-hidden
                className={cn(
                  "w-full max-w-7 origin-bottom rounded-t motion-safe:animate-rise",
                  overloaded ? "bg-status-alert" : "bg-primary"
                )}
                // 75 % au plus : il faut garder la place du chiffre.
                style={{
                  height: `${(free / Math.max(trucks.length, 1)) * 75}%`,
                  animationDelay: `${300 + index * 35}ms`,
                }}
              />
            </div>
            <span className="mt-1.5 block text-xs text-muted-foreground">
              <span className="sm:hidden">
                {shortWeekday.format(new Date(date)).slice(0, 1)}
              </span>
              <span className="hidden sm:inline">
                {shortWeekday.format(new Date(date))}
              </span>
            </span>
            <span className="block text-sm font-semibold tabular-nums">
              {Number(date.slice(8))}
            </span>
          </li>
        ))}
      </ol>
      {loads.some(({ overloaded }) => overloaded) && (
        <p className="mt-3 flex items-center gap-2 text-sm">
          <span
            aria-hidden
            className="h-3.5 w-5 rounded-[4px] bg-status-alert"
          />
          Plus de demandes que de camions libres
        </p>
      )}
    </section>
  )
}

function SectionTitle({
  href,
  linkLabel,
  children,
}: {
  href?: string
  linkLabel?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="text-lg font-bold tracking-tight">{children}</h2>
      {href && (
        <Link
          href={href}
          className="shrink-0 rounded-sm text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {linkLabel}
        </Link>
      )}
    </div>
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
      <SectionTitle href={href} linkLabel={linkLabel}>
        {title}
      </SectionTitle>
      {children.length > 0 ? (
        <ShortList limit={3} className="mt-2">
          {children}
        </ShortList>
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
        className="group flex min-h-16 items-center gap-4 rounded-sm py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring [&>span:first-child]:transition-transform [&>span:first-child]:duration-300 motion-safe:hover:[&>span:first-child]:-translate-y-0.5"
      >
        {children}
        <ChevronRight
          aria-hidden
          className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-primary motion-safe:group-hover:translate-x-1"
        />
      </Link>
    </li>
  )
}

function AlertItem({ alert }: { alert: Alert }) {
  const urgent = alert.level === "urgent"
  return (
    <Item href={alert.href}>
      <span
        className={cn(
          "flex h-14 w-22 shrink-0 items-center justify-center rounded-lg px-1.5",
          alert.truck ? "bg-stage" : "bg-status-alert-soft"
        )}
      >
        {alert.truck ? (
          <Image
            src={truckModels[alert.truck.model].image}
            alt=""
            width={1418}
            height={631}
            sizes="88px"
            className="h-auto w-full transition-transform duration-500 ease-out motion-safe:group-hover:translate-x-1.5"
          />
        ) : (
          <CircleAlert aria-hidden className="size-6 text-status-alert" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-semibold transition-colors group-hover:text-primary">
          {alert.title}
        </span>
        <span className="block text-sm text-muted-foreground">
          <span
            role="img"
            aria-label={urgent ? "Urgent" : "Bientôt"}
            className={cn(
              "mr-2 inline-block size-2 rounded-full align-middle",
              urgent ? "bg-status-alert" : "bg-status-service"
            )}
          />
          {alert.detail}
        </span>
      </span>
    </Item>
  )
}

export function HomeOverview() {
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const { teamInfo } = useSettings()
  const today = useToday()
  if (!today) return null

  const bookings = getBookings(trucks, reservations, today)
  const pending = reservations
    .filter((item) => item.status === "en attente")
    .sort((a, b) => a.from.localeCompare(b.from))

  return (
    <>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground first-letter:uppercase">
        {longDate.format(new Date(today))}
      </p>
      <FleetScene trucks={trucks} today={today} />
      <div
        className="mt-9 grid items-start gap-x-14 gap-y-10 motion-safe:animate-fade-up lg:grid-cols-2"
        style={{ animationDelay: "250ms" }}
      >
        <Section
          title={`Demandes en attente (${pending.length})`}
          href="/reservations"
          linkLabel="Tout traiter"
          empty="Aucune demande à traiter."
        >
          {pending.map((item) => (
            <Item key={item.id} href="/reservations">
              <DateTile date={item.from} team={item.team} />
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-semibold transition-colors group-hover:text-primary">
                  {item.action} à {item.place}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {teamInfo(item.team).label}, {item.requester}
                  {item.truckCount > 1 && `, ${item.truckCount} camions`}
                </span>
              </span>
            </Item>
          ))}
        </Section>
        <Section title="À surveiller" empty="Rien à signaler.">
          {getAlerts(trucks, bookings, today).map((alert) => (
            <AlertItem key={alert.id} alert={alert} />
          ))}
        </Section>
      </div>
      <div
        className="mt-10 motion-safe:animate-fade-up"
        style={{ animationDelay: "350ms" }}
      >
        <Availability trucks={trucks} bookings={bookings} today={today} />
      </div>
    </>
  )
}
