"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { useReservations } from "@/components/reservations-provider"
import { TeamLabel } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatPeriod } from "@/lib/format"
import {
  getBookings,
  getDayLoad,
  type Booking,
  type BookingKind,
  type DayLoad,
} from "@/lib/reservations"
import { teamNames, teams } from "@/lib/teams"
import { sites, truckModels } from "@/lib/trucks"

const stripes =
  "repeating-linear-gradient(135deg, #f4b8b2 0 4px, #fde8e6 4px 9px)"

/** La couleur dit l'équipe ; le rouge est réservé à ce qui bloque ou attend. */
function bookingStyle({ kind, team }: Pick<Booking, "kind" | "team">): {
  className: string
  style?: React.CSSProperties
} {
  if (kind === "en attente")
    return {
      className:
        "border-2 border-dashed border-status-alert bg-background text-status-alert",
    }
  if (kind === "immobilisé" || !team)
    return {
      className: "border-status-alert/50 text-status-alert",
      style: { background: stripes },
    }
  const { color, ink } = teams[team]
  return kind === "terminé"
    ? {
        className: "border-foreground/10 text-foreground",
        style: {
          backgroundColor: `color-mix(in srgb, ${color} 30%, white)`,
        },
      }
    : {
        className: "border-foreground/25",
        style: { backgroundColor: color, color: ink },
      }
}

const kindLabels: Record<BookingKind, string> = {
  "en cours": "En cours",
  "à venir": "Réservé",
  "en attente": "Demande en attente",
  immobilisé: "Immobilisé",
  terminé: "Terminé",
}

const monthFormat = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const weekdayFormat = new Intl.DateTimeFormat("fr-FR", {
  weekday: "narrow",
  timeZone: "UTC",
})

/** Répartit les réservations qui se chevauchent sur plusieurs lignes. */
function assignLanes(bookings: Booking[]) {
  const laneEnds: string[] = []
  return [...bookings]
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((booking) => {
      const free = laneEnds.findIndex((end) => end < booking.from)
      const lane = free === -1 ? laneEnds.length : free
      laneEnds[lane] = booking.to
      return { booking, lane }
    })
}

type Day = { date: string; number: number; weekday: string; weekend: boolean }

function CalendarRow({
  title,
  subtitle,
  href,
  compact,
  days,
  bookings,
  today,
  selectedId,
  onSelect,
}: {
  title: string
  subtitle?: string
  href?: string
  compact?: boolean
  days: Day[]
  bookings: Booking[]
  today: string
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const first = days[0]!.date
  const last = days[days.length - 1]!.date

  return (
    <div className="flex border-t">
      <div
        className={cn(
          "sticky left-0 z-10 flex w-28 shrink-0 flex-col justify-center border-r bg-background pr-3 md:w-36",
          compact ? "py-1.5 text-sm" : "py-3"
        )}
      >
        {href ? (
          <Link
            href={href}
            className="rounded-sm font-bold tracking-tight outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            {title}
          </Link>
        ) : (
          <p className="font-bold tracking-tight">{title}</p>
        )}
        {subtitle && (
          <p className="text-[0.8125rem] text-muted-foreground">{subtitle}</p>
        )}
      </div>
      <div
        className={cn(
          "relative grid flex-1 content-center gap-y-1",
          compact ? "auto-rows-[1.75rem] py-1.5" : "auto-rows-[2.25rem] py-3"
        )}
        style={{
          gridTemplateColumns: `repeat(${days.length}, minmax(1.75rem, 1fr))`,
        }}
      >
        <div
          aria-hidden
          className="absolute inset-0 grid"
          style={{ gridTemplateColumns: "inherit" }}
        >
          {days.map((day) => (
            <div
              key={day.date}
              className={cn(
                day.weekend && "bg-muted",
                day.date === today && "bg-status-taken-soft"
              )}
            />
          ))}
        </div>
        {assignLanes(bookings).map(({ booking, lane }) => {
          const start = booking.from < first ? first : booking.from
          const end = booking.to > last ? last : booking.to
          const startDay = Number(start.slice(8))
          const endDay = Number(end.slice(8))
          const look = bookingStyle(booking)

          return (
            <button
              key={booking.id}
              type="button"
              onClick={() => onSelect(booking.id)}
              aria-pressed={booking.id === selectedId}
              aria-label={`${title}, ${booking.title}, ${formatPeriod(booking.from, booking.to)}, ${kindLabels[booking.kind]}`}
              style={{
                gridColumn: `${startDay} / ${endDay + 1}`,
                gridRow: lane + 1,
                ...look.style,
              }}
              className={cn(
                "relative mx-px min-w-0 cursor-pointer truncate border px-1.5 text-left text-[0.8125rem] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-2 aria-pressed:ring-foreground",
                booking.from >= first && "rounded-l-md",
                booking.to <= last && "rounded-r-md",
                look.className
              )}
            >
              {endDay > startDay && booking.place}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-t bg-stage py-1.5">
      <h3 className="sticky left-0 w-fit px-2 text-sm font-bold">{children}</h3>
    </div>
  )
}

/** Camions libres chaque jour, en rouge s'il y a plus de demandes que de camions. */
function DayLoadRow({ loads, today }: { loads: DayLoad[]; today: string }) {
  return (
    <div className="flex border-t">
      <p className="sticky left-0 z-10 flex w-28 shrink-0 items-center border-r bg-background py-2 pr-2 text-sm font-semibold md:w-36">
        Camions libres
      </p>
      <div
        className="grid flex-1"
        style={{
          gridTemplateColumns: `repeat(${loads.length}, minmax(1.75rem, 1fr))`,
        }}
      >
        {loads.map(({ date, free, pending, overloaded }) => {
          const alert = overloaded && date >= today
          return (
            <span
              key={date}
              title={
                alert
                  ? `${pending} demandes en attente pour ${free} camion${free > 1 ? "s" : ""} libre${free > 1 ? "s" : ""}`
                  : undefined
              }
              className={cn(
                "flex items-center justify-center text-sm font-semibold tabular-nums",
                date < today && "text-muted-foreground",
                alert && "bg-status-alert text-white"
              )}
            >
              {free}
              {alert && <span className="sr-only">, pas assez de camions</span>}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function Legend() {
  const states = [
    { label: "Demande en attente", kind: "en attente", team: null },
    {
      label: "Immobilisé (panne, CT, révision)",
      kind: "immobilisé",
      team: null,
    },
    { label: "Terminé, en plus pâle", kind: "terminé", team: "CEL & PARA" },
  ] as const

  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {teamNames.map((team) => (
        <li key={team}>
          <TeamLabel team={team} />
        </li>
      ))}
      {states.map(({ label, ...state }) => {
        const look = bookingStyle(state)
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn("h-3.5 w-5 rounded-[4px] border", look.className)}
              style={look.style}
            />
            {label}
          </li>
        )
      })}
      <li className="flex items-center gap-2">
        <span
          aria-hidden
          className="flex h-4 w-5 items-center justify-center rounded-[4px] bg-status-alert text-xs font-semibold text-white"
        >
          0
        </span>
        Plus de demandes que de camions
      </li>
    </ul>
  )
}

function MonthCalendar({ today }: { today: string }) {
  const { trucks, trailers } = useTrucks()
  const { reservations } = useReservations()
  const [month, setMonth] = React.useState(today.slice(0, 7))
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  const year = Number(month.slice(0, 4))
  const monthIndex = Number(month.slice(5)) - 1
  const dayCount = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const days = Array.from({ length: dayCount }, (_, index): Day => {
    const date = new Date(Date.UTC(year, monthIndex, index + 1))
    return {
      date: date.toISOString().slice(0, 10),
      number: index + 1,
      weekday: weekdayFormat.format(date),
      weekend: date.getUTCDay() % 6 === 0,
    }
  })

  // Quand le mois ne tient pas à l'écran (téléphone), on l'ouvre sur aujourd'hui.
  const scroller = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const element = scroller.current
    if (!element) return
    const day = month === today.slice(0, 7) ? Number(today.slice(8)) : 1
    const hidden = element.scrollWidth - element.clientWidth
    element.scrollLeft = (hidden * (day - 1)) / (dayCount - 1)
  }, [month, today, dayCount])

  function changeMonth(offset: number) {
    const next = new Date(Date.UTC(year, monthIndex + offset, 1))
    setMonth(next.toISOString().slice(0, 7))
    setSelectedId(null)
  }

  const bookings = getBookings(trucks, reservations)
  const visible = bookings.filter(
    (booking) =>
      booking.from <= days[dayCount - 1]!.date && booking.to >= days[0]!.date
  )
  const unassigned = visible.filter((booking) => booking.truckId === null)
  const selected = visible.find((booking) => booking.id === selectedId)
  const selectedTruck = trucks.find((truck) => truck.id === selected?.truckId)
  const selectedTrailer = trailers.find(
    (trailer) => trailer.id === selected?.trailerId
  )
  const loads = days.map((day) => getDayLoad(trucks, bookings, day.date))
  const rowProps = { days, today, selectedId, onSelect: setSelectedId }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="size-10"
            aria-label="Mois précédent"
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            className="size-10"
            aria-label="Mois suivant"
            onClick={() => changeMonth(1)}
          >
            <ChevronRight aria-hidden />
          </Button>
          <h2
            aria-live="polite"
            className="ml-2 text-lg font-bold tracking-tight first-letter:uppercase"
          >
            {monthFormat.format(new Date(Date.UTC(year, monthIndex, 1)))}
          </h2>
          {month !== today.slice(0, 7) && (
            <Button
              variant="ghost"
              className="h-10 px-3 text-primary"
              onClick={() => {
                setMonth(today.slice(0, 7))
                setSelectedId(null)
              }}
            >
              Aujourd’hui
            </Button>
          )}
        </div>
      </div>
      <Legend />

      <div ref={scroller} className="relative mt-5 overflow-x-auto">
        <div style={{ minWidth: `${9 + dayCount * 1.75}rem` }}>
          <div className="flex">
            <div className="sticky left-0 z-10 w-28 shrink-0 border-r bg-background md:w-36" />
            <div
              className="grid flex-1"
              style={{
                gridTemplateColumns: `repeat(${dayCount}, minmax(1.75rem, 1fr))`,
              }}
            >
              {days.map((day) => (
                <div
                  key={day.date}
                  aria-current={day.date === today ? "date" : undefined}
                  className={cn(
                    "py-2 text-center text-[0.8125rem] tabular-nums",
                    day.weekend && "bg-muted",
                    day.date === today &&
                      "bg-status-taken-soft font-bold text-primary"
                  )}
                >
                  <span aria-hidden className="block text-xs uppercase">
                    {day.weekday}
                  </span>
                  {day.number}
                </div>
              ))}
            </div>
          </div>
          <DayLoadRow loads={loads} today={today} />
          {unassigned.length > 0 && (
            <CalendarRow
              title="À attribuer"
              bookings={unassigned}
              {...rowProps}
            />
          )}
          {sites.map((site) => {
            const here = trucks.filter((truck) => truck.site === site)
            if (here.length === 0) return null
            return (
              <React.Fragment key={site}>
                <GroupTitle>{site}</GroupTitle>
                {here.map((truck) => (
                  <CalendarRow
                    key={truck.id}
                    title={truck.name}
                    subtitle={truckModels[truck.model].label}
                    href={`/camions/${truck.id}`}
                    bookings={visible.filter(
                      (booking) => booking.truckId === truck.id
                    )}
                    {...rowProps}
                  />
                ))}
              </React.Fragment>
            )
          })}
          <GroupTitle>Remorques</GroupTitle>
          {trailers.map((trailer) => (
            <CalendarRow
              key={trailer.id}
              title={trailer.name}
              subtitle={trailer.site}
              compact
              bookings={visible.filter(
                (booking) => booking.trailerId === trailer.id
              )}
              {...rowProps}
            />
          ))}
        </div>
      </div>

      <div
        aria-live="polite"
        className={cn(
          "min-h-20 border-t bg-background py-4",
          selected && "sticky bottom-0 z-20"
        )}
      >
        {selected ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-lg font-bold tracking-tight">
                {selected.title}
              </p>
              <p className="mt-0.5 text-[0.9375rem]">
                {selectedTruck?.name ?? "Camion à attribuer"}
                {selectedTrailer && ` et ${selectedTrailer.name.toLowerCase()}`}
                , {formatPeriod(selected.from, selected.to)}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {selected.team && <TeamLabel team={selected.team} />}
                <span className="text-muted-foreground">
                  {kindLabels[selected.kind]}
                  {selected.person && `, ${selected.person}`}
                </span>
              </p>
            </div>
            {selected.kind === "en attente" && (
              <Button
                className="h-10 px-4"
                nativeButton={false}
                render={<Link href="/reservations" />}
              >
                Traiter la demande
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Clique sur une réservation pour voir le détail.
          </p>
        )}
      </div>
    </>
  )
}

export function FleetCalendar() {
  const today = useToday()
  return today ? <MonthCalendar today={today} /> : null
}
