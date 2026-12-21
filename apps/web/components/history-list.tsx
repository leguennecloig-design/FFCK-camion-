"use client"

import {
  CalendarCheck,
  History,
  QrCode,
  Search,
  Settings,
  TriangleAlert,
  Truck as TruckIcon,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Tabs } from "@workspace/ui/components/tabs"
import { cn } from "@workspace/ui/lib/utils"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { Select } from "@/components/form-fields"
import { useTrucks } from "@/components/trucks-provider"
import { useHistory } from "@/hooks/use-history"
import { useToday } from "@/hooks/use-today"
import { daysBetween, plainText } from "@/lib/format"
import {
  historyKinds,
  type HistoryEntry,
  type HistoryKind,
} from "@/lib/history"

const looks: Record<HistoryKind, { icon: LucideIcon; tone: string }> = {
  réservation: { icon: CalendarCheck, tone: "bg-stage text-primary" },
  qr: { icon: QrCode, tone: "bg-primary text-primary-foreground" },
  problème: {
    icon: TriangleAlert,
    tone: "bg-status-alert-soft text-status-alert",
  },
  flotte: { icon: TruckIcon, tone: "bg-stage text-primary" },
  administration: { icon: Settings, tone: "bg-muted text-foreground" },
}

const PAGE = 50

const longDate = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

function dayTitle(date: string, today: string) {
  const days = daysBetween(date, today)
  if (days === 0) return "Aujourd’hui"
  if (days === 1) return "Hier"
  return longDate.format(new Date(date))
}

/** Du plus récent au plus ancien ; à égalité, la dernière ligne enregistrée d'abord. */
function sortEntries(entries: HistoryEntry[]) {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        b.entry.date.localeCompare(a.entry.date) ||
        (b.entry.time ?? "").localeCompare(a.entry.time ?? "") ||
        b.index - a.index
    )
    .map(({ entry }) => entry)
}

/** Tout ce qui s'est passé dans l'app, jour par jour. */
export function HistoryList() {
  const today = useToday()
  const entries = useHistory()
  const { allTrucks: trucks } = useTrucks()
  const [kind, setKind] = React.useState<HistoryKind | "tout">("tout")
  const [truckId, setTruckId] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [limit, setLimit] = React.useState(PAGE)
  const sorted = React.useMemo(() => sortEntries(entries), [entries])
  if (!today) return null

  const wanted = plainText(query.trim())
  const found = sorted.filter(
    (entry) =>
      (kind === "tout" || entry.kind === kind) &&
      (!truckId || entry.truckIds.includes(truckId)) &&
      plainText(`${entry.title} ${entry.detail} ${entry.actor}`).includes(
        wanted
      )
  )
  const shown = found.slice(0, limit)
  const days = [...new Set(shown.map(({ date }) => date))]

  return (
    <div className="mt-6">
      <Tabs
        value={kind}
        onValueChange={(value) => {
          setKind(value as HistoryKind | "tout")
          setLimit(PAGE)
        }}
      >
        <AppTabsList aria-label="Type d’action">
          <AppTabsTrigger value="tout">Tout</AppTabsTrigger>
          {Object.entries(historyKinds).map(([value, label]) => (
            <AppTabsTrigger key={value} value={value}>
              {label}
            </AppTabsTrigger>
          ))}
        </AppTabsList>
      </Tabs>
      <div className="mt-4 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Rechercher dans l’historique"
            placeholder="Personne, lieu, action…"
            autoComplete="off"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setLimit(PAGE)
            }}
            className="h-10 pl-9"
          />
        </div>
        <Select
          aria-label="Filtrer par camion"
          className="w-48"
          value={truckId}
          onChange={(event) => {
            setTruckId(event.target.value)
            setLimit(PAGE)
          }}
        >
          <option value="">Tous les camions</option>
          {trucks.map((truck) => (
            <option key={truck.id} value={truck.id}>
              {truck.name}
            </option>
          ))}
        </Select>
      </div>

      {found.length === 0 && (
        <div
          role="status"
          className="flex flex-col items-center gap-3 py-14 text-center text-muted-foreground"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-stage">
            <History aria-hidden className="size-6 text-primary" />
          </span>
          Aucune action trouvée.
        </div>
      )}

      {days.map((date) => (
        <section key={date} className="mt-7">
          <h2 className="border-b pb-2 text-[0.9375rem] font-bold first-letter:uppercase">
            {dayTitle(date, today)}
          </h2>
          <ul>
            {shown
              .filter((entry) => entry.date === date)
              .map((entry) => {
                const { icon: Icon, tone } = looks[entry.kind]
                return (
                  <li
                    key={entry.id}
                    className="flex items-start gap-3.5 border-b py-3 last:border-0"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
                        tone
                      )}
                    >
                      <Icon
                        aria-label={historyKinds[entry.kind]}
                        className="size-[1.125rem]"
                        strokeWidth={1.75}
                      />
                    </span>
                    <div className="min-w-0 flex-1 md:flex md:items-start md:gap-6">
                      <div className="min-w-0 md:flex-1">
                        <p className="text-[0.9375rem] font-semibold">
                          {entry.title}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {entry.detail}
                        </p>
                      </div>
                      <p className="mt-1 text-sm md:mt-0.5 md:w-40">
                        {trucks
                          .filter(({ id }) => entry.truckIds.includes(id))
                          .map((truck) => (
                            <Link
                              key={truck.id}
                              href={`/camions/${truck.id}`}
                              className="mr-2.5 rounded-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {truck.name}
                            </Link>
                          ))}
                      </p>
                      <p className="mt-0.5 text-sm font-medium md:w-40">
                        {entry.actor}
                      </p>
                    </div>
                    <time
                      dateTime={
                        entry.time ? `${entry.date}T${entry.time}` : entry.date
                      }
                      className="mt-0.5 w-11 shrink-0 text-right text-sm text-muted-foreground tabular-nums"
                    >
                      {entry.time}
                    </time>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}

      {found.length > limit && (
        <Button
          variant="outline"
          className="mx-auto mt-6 flex h-10 px-4"
          onClick={() => setLimit(limit + PAGE)}
        >
          Voir plus
        </Button>
      )}
    </div>
  )
}
