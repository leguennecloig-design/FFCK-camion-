"use client"

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { Disclosure } from "@/components/disclosure"
import { Select, SiteFilter } from "@/components/form-fields"
import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { TeamLabel } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import {
  calendarViews,
  getPeriod,
  shiftPeriod,
  type CalendarView,
  type Period,
} from "@/lib/calendar"
import { daysBetween, formatDate, formatPeriod } from "@/lib/format"
import {
  getBookings,
  getDayLoad,
  type Booking,
  type BookingKind,
  type DayLoad,
} from "@/lib/reservations"
import type { Team, TeamInfo } from "@/lib/teams"
import type { Site } from "@/lib/trucks"

const stripes =
  "repeating-linear-gradient(135deg, #f4b8b2 0 4px, #fde8e6 4px 9px)"

/** La couleur dit l'équipe ; le rouge est réservé à ce qui bloque ou attend. */
function bookingStyle(
  { kind, team }: Pick<Booking, "kind" | "team">,
  teamInfo: (team: Team) => TeamInfo
): {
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
  const { color, ink } = teamInfo(team)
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

/** Colonnes communes à toutes les lignes : une par jour. */
function dayColumns(period: Period) {
  return {
    gridTemplateColumns: `repeat(${period.days.length}, minmax(0, 1fr))`,
  }
}

const labelColumn =
  "sticky left-0 z-10 w-28 shrink-0 border-r bg-background md:w-36"

/** Repères derrière les barres : week-ends, débuts de mois et aujourd'hui. */
function DayBands({
  view,
  period,
  today,
}: {
  view: CalendarView
  period: Period
  today: string
}) {
  return (
    <div
      aria-hidden
      className="absolute inset-0 grid"
      style={dayColumns(period)}
    >
      {period.days.map((day, index) => {
        const isToday = day.date === today
        const weekend = day.weekend && view !== "annee"
        const monthStart = day.number === 1 && index > 0
        if (!isToday && !weekend && !monthStart) return null
        return (
          <div
            key={day.date}
            style={{ gridColumn: index + 1, gridRow: 1 }}
            className={cn(
              weekend && "bg-muted",
              monthStart && "border-l",
              isToday &&
                (view === "annee" ? "bg-primary/50" : "bg-status-taken-soft")
            )}
          />
        )
      })}
    </div>
  )
}

function CalendarHeader({
  view,
  period,
  today,
  onOpenMonth,
}: {
  view: CalendarView
  period: Period
  today: string
  onOpenMonth: (date: string) => void
}) {
  const long = view === "annee" || view === "trimestre"

  return (
    <div className="flex">
      <div className={labelColumn} />
      <div className="grid min-w-0 flex-1" style={dayColumns(period)}>
        {long &&
          period.months.map((month) => (
            <button
              key={month.date}
              type="button"
              onClick={() => onOpenMonth(month.date)}
              title={`Ouvrir ${month.name}`}
              style={{
                gridColumn: `${month.index + 1} / span ${month.length}`,
              }}
              className={cn(
                "h-10 min-w-0 cursor-pointer truncate px-1.5 text-left text-sm font-semibold outline-none first-letter:uppercase hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                month.index > 0 && "border-l",
                month.date.slice(0, 7) === today.slice(0, 7) && "text-primary"
              )}
            >
              {month.name}
            </button>
          ))}
        {view === "trimestre" &&
          period.days.map(
            (day, index) =>
              day.monday && (
                <span
                  key={day.date}
                  style={{ gridColumn: `${index + 1} / span 3`, gridRow: 2 }}
                  className="pb-1.5 text-xs text-muted-foreground tabular-nums"
                >
                  {day.number}
                </span>
              )
          )}
        {!long &&
          period.days.map((day) => (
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
              <span
                aria-hidden
                className={cn("block text-xs", view === "mois" && "uppercase")}
              >
                {day.weekday}
              </span>
              {day.number}
            </div>
          ))}
      </div>
    </div>
  )
}

function CalendarRow({
  title,
  subtitle,
  href,
  compact,
  view,
  period,
  bookings,
  today,
  selectedId,
  onSelect,
}: {
  title: string
  subtitle?: string
  href?: string
  compact?: boolean
  view: CalendarView
  period: Period
  bookings: Booking[]
  today: string
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const { teamInfo } = useSettings()
  return (
    <div className="flex border-t">
      <div
        className={cn(
          labelColumn,
          "flex flex-col justify-center pr-3",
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
          <p className="truncate text-[0.8125rem] text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      <div
        className={cn(
          "relative grid min-w-0 flex-1 content-center gap-y-1",
          compact ? "auto-rows-[1.75rem] py-1.5" : "auto-rows-[2.25rem] py-3"
        )}
        style={dayColumns(period)}
      >
        <DayBands view={view} period={period} today={today} />
        {assignLanes(bookings).map(({ booking, lane }) => {
          const start = booking.from < period.from ? period.from : booking.from
          const end = booking.to > period.to ? period.to : booking.to
          const length = daysBetween(start, end) + 1
          const look = bookingStyle(booking, teamInfo)
          const labelled = length >= calendarViews[view].labelFrom

          return (
            <button
              key={booking.id}
              type="button"
              onClick={() => onSelect(booking.id)}
              aria-pressed={booking.id === selectedId}
              aria-label={`${title}, ${booking.title}, ${formatPeriod(booking.from, booking.to)}, ${kindLabels[booking.kind]}`}
              title={`${booking.title}, ${formatPeriod(booking.from, booking.to)}`}
              style={{
                gridColumn: `${daysBetween(period.from, start) + 1} / span ${length}`,
                gridRow: lane + 1,
                ...look.style,
              }}
              className={cn(
                "relative cursor-pointer truncate border text-left text-[0.8125rem] font-semibold transition-[filter,translate,box-shadow] duration-200 outline-none hover:z-10 hover:shadow-md hover:brightness-95 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:z-10 aria-pressed:ring-2 aria-pressed:ring-foreground motion-safe:hover:-translate-y-0.5",
                labelled && "px-1.5",
                view === "annee" ? "min-w-2" : "mx-px min-w-0",
                booking.from >= period.from &&
                  (view === "annee" ? "rounded-l-sm" : "rounded-l-md"),
                booking.to <= period.to &&
                  (view === "annee" ? "rounded-r-sm" : "rounded-r-md"),
                look.className
              )}
            >
              {labelled && (view === "semaine" ? booking.title : booking.place)}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Camions libres chaque jour, en rouge s'il y a plus de demandes que de camions. */
function DayLoadRow({
  loads,
  view,
  period,
  today,
}: {
  loads: DayLoad[]
  view: CalendarView
  period: Period
  today: string
}) {
  // Sur un trimestre ou une année, les chiffres ne tiennent pas : on ne garde que les manques.
  const numbers = view === "mois" || view === "semaine"

  return (
    <div className="flex border-t">
      <p
        className={cn(
          labelColumn,
          "flex min-h-10 items-center py-2 pr-2 text-sm font-semibold"
        )}
      >
        {numbers ? "Camions libres" : "Manque de camions"}
      </p>
      <div className="relative grid min-w-0 flex-1" style={dayColumns(period)}>
        {!numbers && <DayBands view={view} period={period} today={today} />}
        {loads.map(({ date, free, pending, overloaded }, index) => {
          const alert = overloaded && date >= today
          if (!numbers && !alert) return null
          return (
            <span
              key={date}
              title={
                alert
                  ? `${formatDate(date)} : ${pending} demande${pending > 1 ? "s" : ""} en attente pour ${free} camion${free > 1 ? "s" : ""} libre${free > 1 ? "s" : ""}`
                  : undefined
              }
              style={{ gridColumn: index + 1, gridRow: 1 }}
              className={cn(
                "relative flex items-center justify-center text-sm font-semibold tabular-nums",
                date < today && "text-muted-foreground",
                alert && "bg-status-alert text-white"
              )}
            >
              {numbers && free}
              {alert && (
                <span className="sr-only">
                  {numbers ? ", " : `${formatDate(date)}, `}pas assez de camions
                </span>
              )}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function Legend() {
  const { teamNames, teamInfo } = useSettings()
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
    <Disclosure label="Légende des couleurs" className="mt-2">
      <ul className="flex flex-wrap gap-x-5 gap-y-2 pb-2 text-sm">
        {teamNames.map((team) => (
          <li key={team}>
            <TeamLabel team={team} />
          </li>
        ))}
        {states.map(({ label, ...state }) => {
          const look = bookingStyle(state, teamInfo)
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
    </Disclosure>
  )
}

function Planning({ today }: { today: string }) {
  const { trucks, trailers } = useTrucks()
  const { reservations } = useReservations()
  const [view, setView] = React.useState<CalendarView>("mois")
  // N'importe quel jour de la période affichée.
  const [anchor, setAnchor] = React.useState(today)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [site, setSite] = React.useState<Site | null>(null)
  const [showTrailers, setShowTrailers] = React.useState(false)
  const inSite = (item: { site: Site }) => !site || item.site === site

  const period = getPeriod(view, anchor)
  const dayCount = period.days.length
  const showsToday = period.from <= today && period.to >= today

  // Quand la période ne tient pas à l'écran (téléphone), on l'ouvre sur aujourd'hui.
  const scroller = React.useRef<HTMLDivElement>(null)
  const todayIndex = showsToday ? daysBetween(period.from, today) : 0
  React.useEffect(() => {
    const element = scroller.current
    if (!element) return
    const hidden = element.scrollWidth - element.clientWidth
    element.scrollLeft = (hidden * todayIndex) / (dayCount - 1)
  }, [period.from, todayIndex, dayCount])

  function changeView(next: CalendarView) {
    // En zoomant, on reste autour d'aujourd'hui s'il est affiché.
    setAnchor(showsToday ? today : period.from)
    setView(next)
  }

  function move(direction: 1 | -1) {
    setAnchor(shiftPeriod(view, anchor, direction))
    setSelectedId(null)
  }

  const bookings = getBookings(trucks, reservations)
  const visible = bookings.filter(
    (booking) => booking.from <= period.to && booking.to >= period.from
  )
  const unassigned = visible.filter((booking) => booking.truckId === null)
  const selected = visible.find((booking) => booking.id === selectedId)
  const selectedTruck = trucks.find((truck) => truck.id === selected?.truckId)
  const selectedTrailer = trailers.find(
    (trailer) => trailer.id === selected?.trailerId
  )
  const loads = period.days.map((day) => getDayLoad(trucks, bookings, day.date))
  const rowProps = {
    view,
    period,
    today,
    selectedId,
    onSelect: setSelectedId,
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="size-10"
            aria-label={calendarViews[view].previous}
            onClick={() => move(-1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            className="size-10"
            aria-label={calendarViews[view].next}
            onClick={() => move(1)}
          >
            <ChevronRight aria-hidden />
          </Button>
          <h2
            aria-live="polite"
            className="ml-2 text-lg font-bold tracking-tight first-letter:uppercase"
          >
            {period.title}
          </h2>
          {!showsToday && (
            <Button
              variant="ghost"
              className="h-10 px-3 text-primary"
              onClick={() => {
                setAnchor(today)
                setSelectedId(null)
              }}
            >
              Aujourd’hui
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            aria-label="Choisir la vue"
            className="w-48"
            value={view}
            onChange={(event) => changeView(event.target.value as CalendarView)}
          >
            {Object.entries(calendarViews).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <SiteFilter value={site} onChange={setSite} />
        </div>
      </div>
      <Legend />

      <div ref={scroller} className="relative mt-2 overflow-x-auto">
        <div
          style={{
            minWidth: `${9 + dayCount * calendarViews[view].dayWidth}rem`,
          }}
        >
          <CalendarHeader
            view={view}
            period={period}
            today={today}
            onOpenMonth={(date) => {
              setAnchor(date)
              setView("mois")
            }}
          />
          {/* Les demandes ne visent pas un site : ces deux lignes valent pour toute la flotte. */}
          {!site && (
            <DayLoadRow
              loads={loads}
              view={view}
              period={period}
              today={today}
            />
          )}
          {!site && unassigned.length > 0 && (
            <CalendarRow
              title="À attribuer"
              bookings={unassigned}
              {...rowProps}
            />
          )}
          {trucks.filter(inSite).map((truck) => (
            <CalendarRow
              key={truck.id}
              title={truck.name}
              subtitle={truck.site}
              href={`/camions/${truck.id}`}
              bookings={visible.filter(
                (booking) => booking.truckId === truck.id
              )}
              {...rowProps}
            />
          ))}
          <div className="border-y">
            <button
              type="button"
              aria-expanded={showTrailers}
              onClick={() => setShowTrailers(!showTrailers)}
              className="sticky left-0 flex h-11 cursor-pointer items-center gap-1.5 rounded-sm text-sm font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              Remorques ({trailers.filter(inSite).length})
              <ChevronDown
                aria-hidden
                className={cn(
                  "size-4 transition-transform",
                  showTrailers && "rotate-180"
                )}
              />
            </button>
          </div>
          {showTrailers &&
            trailers
              .filter(inSite)
              .map((trailer) => (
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
          selected &&
            "sticky bottom-0 z-20 min-h-20 border-t bg-background py-4"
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
        ) : null}
      </div>
    </>
  )
}

export function FleetCalendar() {
  const today = useToday()
  return today ? <Planning today={today} /> : null
}
