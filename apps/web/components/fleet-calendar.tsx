"use client"

import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { Select, SiteFilter } from "@/components/form-fields"
import { ReservationDialog } from "@/components/new-reservation-dialog"
import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { TeamLabel } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import { usePerson } from "@/hooks/use-access"
import { useToday } from "@/hooks/use-today"
import { canManage } from "@/lib/access"
import {
  calendarViews,
  getPeriod,
  shiftPeriod,
  type CalendarView,
  type Period,
} from "@/lib/calendar"
import {
  addDays,
  daysBetween,
  formatDate,
  formatList,
  formatPeriod,
} from "@/lib/format"
import {
  findConflict,
  getBookings,
  getDayLoad,
  type Booking,
  type BookingKind,
  type DayLoad,
} from "@/lib/reservations"
import type { Team, TeamInfo } from "@/lib/teams"
import type { Site } from "@/lib/trucks"

const stripes =
  "repeating-linear-gradient(135deg, #d5dae2 0 3px, #eef0f4 3px 9px)"

const tint = (color: string, amount: number) =>
  `color-mix(in srgb, ${color} ${amount}%, white)`

/**
 * La couleur dit toujours l'équipe, la forme dit l'état :
 * plein = réservé, pâle = terminé, pointillés = en attente, hachures grises = immobilisé.
 * Le texte reste foncé pour se lire sur toutes les couleurs.
 */
function bookingStyle(
  { kind, team }: Pick<Booking, "kind" | "team">,
  teamInfo: (team: Team) => TeamInfo,
  solid = false
): { className: string; style: React.CSSProperties } {
  if (kind === "immobilisé" || !team)
    return {
      className: "border-[#aab2bf] text-foreground",
      style: { background: stripes },
    }
  const { color } = teamInfo(team)
  if (kind === "en attente")
    return {
      className: "border-2 border-dashed bg-background text-foreground",
      style: { borderColor: color },
    }
  const done = kind === "terminé"
  // Vue année : barres trop fines pour un liseré, on remplit de la couleur franche.
  const fill = solid ? (done ? 45 : 100) : done ? 9 : 34
  return {
    className: done ? "text-[#4b5563]" : "text-foreground",
    style: {
      background: solid
        ? tint(color, fill)
        : `linear-gradient(to right, ${tint(color, done ? 50 : 100)} 5px, ${tint(color, fill)} 5px)`,
      borderColor: tint(color, done ? 35 : 75),
    },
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
  const placed = [...bookings]
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((booking) => {
      const free = laneEnds.findIndex((end) => end < booking.from)
      const lane = free === -1 ? laneEnds.length : free
      laneEnds[lane] = booking.to
      return { booking, lane }
    })
  // Le texte peut déborder à droite jusqu'à la réservation suivante de la ligne.
  return placed.map((item, index) => ({
    ...item,
    previous: placed
      .slice(0, index)
      .reverse()
      .find(({ lane }) => lane === item.lane)?.booking,
    next: placed.slice(index + 1).find(({ lane }) => lane === item.lane)
      ?.booking.from,
  }))
}

/** Colonnes communes à toutes les lignes : une par jour. */
function dayColumns(period: Period) {
  return {
    gridTemplateColumns: `repeat(${period.days.length}, minmax(0, 1fr))`,
  }
}

const labelColumn =
  "sticky left-0 z-20 w-28 shrink-0 border-r bg-background md:w-36"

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
        const weekStart = view === "mois" && day.monday && index > 0
        if (!isToday && !weekend && !monthStart && !weekStart) return null
        return (
          <div
            key={day.date}
            style={{ gridColumn: index + 1, gridRow: 1 }}
            className={cn(
              weekend && "bg-muted/70",
              (monthStart || weekStart) && "border-l",
              isToday &&
                (view === "annee"
                  ? "bg-primary"
                  : "border-x border-primary/50 bg-primary/5")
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
                "h-10 min-w-0 cursor-pointer truncate px-1 text-left text-[0.8125rem] font-semibold outline-none first-letter:uppercase hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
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
                day.weekend && "bg-muted/70 text-muted-foreground",
                day.date === today && "font-bold text-primary"
              )}
            >
              <span
                aria-hidden
                className={cn("block text-xs", view === "mois" && "uppercase")}
              >
                {day.weekday}
              </span>
              <span
                className={cn(
                  "mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full text-sm font-semibold",
                  day.date === today && "bg-primary text-primary-foreground"
                )}
              >
                {day.number}
              </span>
            </div>
          ))}
      </div>
    </div>
  )
}

type Resource = "truckId" | "trailerId"

/** Réservation en train d'être dessinée à la souris. */
type Draft = {
  resource: Resource
  /** Ligne et jour où la souris a été enfoncée. */
  startRow: string
  startDay: number
  row: string
  day: number
  /** Souris relâchée : la fenêtre de réservation est ouverte. */
  open: boolean
}

/** Numéro du jour sous la souris, dans une ligne du calendrier. */
function dayUnder(lane: Element, x: number, dayCount: number) {
  const { left, width } = lane.getBoundingClientRect()
  const day = Math.floor(((x - left) / width) * dayCount)
  return Math.min(Math.max(day, 0), dayCount - 1)
}

/** Le cadre bleu qui suit la souris ; rouge si le véhicule est déjà pris. */
function Ghost({
  from,
  length,
  dayCount,
  label,
  blocked,
}: {
  from: number
  length: number
  dayCount: number
  label?: string
  blocked: boolean
}) {
  return (
    <span
      aria-hidden
      data-ghost={blocked ? "pris" : "libre"}
      style={{
        left: `${(from / dayCount) * 100}%`,
        width: `${(length / dayCount) * 100}%`,
      }}
      className={cn(
        "pointer-events-none absolute inset-y-1 z-10 rounded-md border-2",
        blocked
          ? "border-status-alert bg-status-alert/15"
          : "border-primary bg-primary/15"
      )}
    >
      {label && (
        <span
          className={cn(
            "absolute top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap text-white",
            // Près du bord droit, l'étiquette s'aligne à droite pour rester visible.
            from > dayCount * 0.7 ? "right-1" : "left-1",
            blocked ? "bg-status-alert" : "bg-primary"
          )}
        >
          {label}
        </span>
      )}
    </span>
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
  create,
  ghost,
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
  /** Véhicule de la ligne : on peut y dessiner une réservation. */
  create?: { resource: Resource; id: string }
  ghost?: React.ReactNode
}) {
  const { teamInfo } = useSettings()
  const [hover, setHover] = React.useState<number | null>(null)
  const dayCount = period.days.length
  const long = view === "annee" || view === "trimestre"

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
        data-resource={create?.resource}
        data-row={create?.id}
        onPointerMove={(event) =>
          setHover(
            create &&
              event.pointerType === "mouse" &&
              !(event.target as Element).closest("button")
              ? dayUnder(event.currentTarget, event.clientX, dayCount)
              : null
          )
        }
        onPointerLeave={() => setHover(null)}
        className={cn(
          "relative grid min-w-0 flex-1 content-center gap-y-1",
          create && "cursor-cell",
          compact || long
            ? "auto-rows-[1.75rem] py-2"
            : "auto-rows-[minmax(2.75rem,auto)] py-2"
        )}
        style={dayColumns(period)}
      >
        <DayBands view={view} period={period} today={today} />
        {ghost}
        {!ghost && hover !== null && view !== "annee" && (
          <span
            aria-hidden
            style={{
              left: `${(hover / dayCount) * 100}%`,
              width: `${100 / dayCount}%`,
            }}
            className="pointer-events-none absolute inset-y-1 flex items-center justify-center rounded-md bg-primary/10 text-primary"
          >
            {!long && <Plus className="size-4" />}
          </span>
        )}
        {assignLanes(bookings).map(({ booking, lane, previous, next }) => {
          const start = booking.from < period.from ? period.from : booking.from
          const end = booking.to > period.to ? period.to : booking.to
          const length = daysBetween(start, end) + 1
          const look = bookingStyle(booking, teamInfo, view === "annee")
          const room = next && next <= period.to ? next : addDays(period.to, 1)
          const space = daysBetween(start, room)
          const label = view === "semaine" ? booking.title : booking.place
          // Barre trop courte pour le nom : on l'écrit à droite, sinon à gauche.
          // Sur l'année il y en a trop : le nom reste au survol.
          const { fits } = calendarViews[view]
          const inside = fits(label, length)
          const fitsRight = !inside && fits(label, space - length)
          // À gauche, le nom de la réservation d'avant peut déjà prendre de la place.
          const before = daysBetween(
            previous && previous.to >= period.from
              ? addDays(previous.to, 1)
              : period.from,
            start
          )
          const taken =
            previous &&
            !fits(
              previous.place,
              daysBetween(
                previous.from < period.from ? period.from : previous.from,
                previous.to
              ) + 1
            )
              ? previous.place
              : ""
          const left = !inside && !fitsRight && fits(taken + label, before)
          // À défaut, un nom coupé à droite vaut mieux que rien.
          const right =
            fitsRight ||
            (view === "trimestre" && !inside && !left && space - length >= 8)
          const detail =
            booking.kind === "immobilisé"
              ? "Immobilisé"
              : booking.team && teamInfo(booking.team).label

          return (
            <button
              key={booking.id}
              type="button"
              onClick={() => onSelect(booking.group)}
              aria-pressed={booking.group === selectedId}
              aria-label={`${title}, ${booking.title}, ${formatPeriod(booking.from, booking.to)}, ${kindLabels[booking.kind]}`}
              title={`${booking.title}, ${formatPeriod(booking.from, booking.to)}`}
              style={{
                gridColumn: `${daysBetween(period.from, start) + 1} / span ${length}`,
                gridRow: lane + 1,
                ...look.style,
              }}
              className={cn(
                "relative flex cursor-pointer flex-col items-start justify-center border text-left transition-[filter,translate] duration-200 outline-none hover:z-10 hover:brightness-95 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:z-10 aria-pressed:ring-2 aria-pressed:ring-foreground motion-safe:hover:-translate-y-0.5",
                view === "annee" ? "min-w-2" : "mx-px min-w-0",
                booking.from >= period.from &&
                  (view === "annee" ? "rounded-l-sm" : "rounded-l-md"),
                booking.to <= period.to &&
                  (view === "annee" ? "rounded-r-sm" : "rounded-r-md"),
                look.className
              )}
            >
              {(inside || right || left) && (
                <span
                  className={cn(
                    "leading-tight",
                    inside
                      ? "sticky left-28 max-w-full py-1 pr-1 pl-2.5 md:left-36"
                      : right
                        ? "absolute left-full pl-1.5"
                        : "absolute right-full pr-1.5 text-right"
                  )}
                  style={
                    inside
                      ? undefined
                      : {
                          width: `${((right ? space - length : before) / length) * 100}%`,
                        }
                  }
                >
                  <span
                    className={cn(
                      "text-[0.8125rem] font-semibold",
                      inside && !long && !compact
                        ? "line-clamp-2"
                        : "block truncate"
                    )}
                  >
                    {label}
                  </span>
                  {!long && !compact && (
                    <span className="block truncate text-xs">{detail}</span>
                  )}
                </span>
              )}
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

/** Seulement les états et les équipes à l'écran ; en mois et en semaine, l'équipe est déjà écrite sur les barres. */
function Legend({
  bookings,
  view,
}: {
  bookings: Booking[]
  view: CalendarView
}) {
  const withTeams = view === "annee" || view === "trimestre"
  const { teamNames, teamInfo } = useSettings()
  const shownTeams = teamNames.filter(
    (team) => withTeams && bookings.some((booking) => booking.team === team)
  )
  const states = (
    [
      ["à venir", "Réservé"],
      ["en attente", "En attente"],
      ["terminé", "Terminé"],
      ["immobilisé", "Immobilisé"],
    ] as const
  ).filter(([kind]) =>
    bookings.some(
      (booking) =>
        booking.kind === kind ||
        (kind === "à venir" && booking.kind === "en cours")
    )
  )
  if (bookings.length === 0) return null

  return (
    <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
      {shownTeams.length > 0 && (
        <ul aria-label="Équipes" className="flex flex-wrap gap-x-4 gap-y-1.5">
          {shownTeams.map((team) => (
            <li key={team}>
              <TeamLabel team={team} />
            </li>
          ))}
        </ul>
      )}
      <ul aria-label="États" className="flex flex-wrap gap-x-4 gap-y-1.5">
        {states.map(([kind, label]) => {
          // Gris neutre : ici seule la forme compte.
          const look = bookingStyle(
            { kind, team: "neutre" },
            () => ({ ...teamInfo(""), color: "#6b7280" }),
            view === "annee"
          )
          return (
            <li key={kind} className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn("h-4 w-7 rounded-[4px] border", look.className)}
                style={look.style}
              />
              {label}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Planning({ today }: { today: string }) {
  const { trucks, trailers } = useTrucks()
  const { reservations } = useReservations()
  const person = usePerson()
  const manager = Boolean(person && canManage(person.profile))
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

  const bookings = getBookings(trucks, reservations, today)
  const visible = bookings.filter(
    (booking) => booking.from <= period.to && booking.to >= period.from
  )
  const shownHere = (booking: Booking) =>
    !site ||
    trucks.some((truck) => truck.id === booking.truckId && inSite(truck))
  const unassigned = visible.filter((booking) => booking.truckId === null)
  // Une réservation de plusieurs camions : une barre par camion, un seul détail.
  const selection = visible.filter((booking) => booking.group === selectedId)
  const selected = selection[0]
  const author = reservations.find(({ id }) => id === selected?.group)?.author
  const unassignedCount = selection.filter(({ truckId }) => !truckId).length
  const selectedNames = [
    ...trucks
      .filter(({ id }) => selection.some(({ truckId }) => truckId === id))
      .map(({ name }) => name),
    ...(unassignedCount > 0
      ? [
          unassignedCount > 1
            ? `${unassignedCount} camions à attribuer`
            : "Camion à attribuer",
        ]
      : []),
    ...trailers
      .filter(({ id }) => selection.some(({ trailerId }) => trailerId === id))
      .map(({ name }) => name.toLowerCase()),
  ]
  const loads = period.days.map((day) => getDayLoad(trucks, bookings, day.date))

  // Dessiner une réservation : on appuie sur un jour libre et on tire,
  // vers la droite pour la durée, vers le bas pour prendre plusieurs camions.
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const drawing = draft !== null && !draft.open
  React.useEffect(() => {
    if (!drawing) return
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDraft(null)
    }
    window.addEventListener("keydown", cancel)
    return () => window.removeEventListener("keydown", cancel)
  }, [drawing])

  const shownTrucks = trucks.filter(inSite)
  const draftFrom = draft ? Math.min(draft.startDay, draft.day) : 0
  const draftTo = draft ? Math.max(draft.startDay, draft.day) : 0
  const draftDates = {
    from: period.days[draftFrom]!.date,
    to: period.days[draftTo]!.date,
  }
  const draftRows = (() => {
    if (!draft) return []
    if (draft.resource === "trailerId") return [draft.startRow]
    const ids = shownTrucks.map(({ id }) => id)
    const edges = [ids.indexOf(draft.startRow), ids.indexOf(draft.row)]
    return ids.slice(Math.min(...edges), Math.max(...edges) + 1)
  })()

  function startDraft(event: React.PointerEvent<HTMLDivElement>) {
    const target = event.target as Element
    const lane = target.closest<HTMLElement>("[data-row]")
    if (event.button !== 0 || !lane || target.closest("button")) return
    // Au doigt, tirer fait défiler le calendrier : seul un appui crée une réservation.
    if (event.pointerType === "mouse")
      event.currentTarget.setPointerCapture(event.pointerId)
    const row = lane.dataset.row!
    const day = dayUnder(lane, event.clientX, dayCount)
    setSelectedId(null)
    setDraft({
      resource: lane.dataset.resource as Resource,
      startRow: row,
      startDay: day,
      row,
      day,
      open: false,
    })
  }

  function moveDraft(event: React.PointerEvent<HTMLDivElement>) {
    if (!drawing || event.pointerType !== "mouse") return
    const lanes = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        `[data-resource="${draft.resource}"]`
      ),
    ]
    if (!lanes[0]) return
    const day = dayUnder(lanes[0], event.clientX, dayCount)
    const over = lanes.find((lane) => {
      const { top, bottom } = lane.getBoundingClientRect()
      return event.clientY >= top && event.clientY <= bottom
    })
    setDraft(
      (current) =>
        current && { ...current, day, row: over?.dataset.row ?? current.row }
    )
  }

  function rowDraft(resource: Resource, id: string) {
    if (draft?.resource !== resource || !draftRows.includes(id)) return {}
    return {
      ghost: (
        <Ghost
          from={draftFrom}
          length={draftTo - draftFrom + 1}
          dayCount={dayCount}
          label={
            id === draftRows[0]
              ? draftFrom === draftTo
                ? formatDate(draftDates.from)
                : formatPeriod(draftDates.from, draftDates.to)
              : undefined
          }
          blocked={Boolean(
            findConflict(bookings, resource, id, draftDates.from, draftDates.to)
          )}
        />
      ),
    }
  }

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
      <Legend bookings={visible.filter(shownHere)} view={view} />

      <div ref={scroller} className="relative mt-2 overflow-x-auto">
        <div
          className="select-none"
          onPointerDown={startDraft}
          onPointerMove={moveDraft}
          onPointerUp={() =>
            setDraft((current) => current && { ...current, open: true })
          }
          onPointerCancel={() => setDraft(null)}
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
          {shownTrucks.map((truck) => (
            <CalendarRow
              key={truck.id}
              title={truck.name}
              subtitle={truck.site}
              href={manager ? `/camions/${truck.id}` : undefined}
              create={{ resource: "truckId", id: truck.id }}
              {...rowDraft("truckId", truck.id)}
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
                  create={{ resource: "trailerId", id: trailer.id }}
                  {...rowDraft("trailerId", trailer.id)}
                  bookings={visible.filter(
                    (booking) => booking.trailerId === trailer.id
                  )}
                  {...rowProps}
                />
              ))}
        </div>
      </div>

      <ReservationDialog
        open={Boolean(draft?.open)}
        onOpenChange={(open) => {
          if (!open) setDraft(null)
        }}
        defaults={{
          ...draftDates,
          [draft?.resource === "trailerId" ? "trailerIds" : "truckIds"]:
            draftRows,
        }}
        onAdded={(id) => {
          setDraft(null)
          setSelectedId(id)
        }}
      />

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
                {formatList(selectedNames)},{" "}
                {formatPeriod(selected.from, selected.to)}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {selected.team && <TeamLabel team={selected.team} />}
                <span className="text-muted-foreground">
                  {kindLabels[selected.kind]}
                  {selected.person && `, ${selected.person}`}
                  {author &&
                    author.name !== selected.person &&
                    `, ajoutée par ${author.name}`}
                </span>
              </p>
            </div>
            {manager && selected.kind === "en attente" && (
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
