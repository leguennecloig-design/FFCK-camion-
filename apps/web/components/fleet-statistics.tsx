"use client"

import Image from "next/image"
import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

import { Select } from "@/components/form-fields"
import { TeamSwatch } from "@/components/team-swatch"
import { useSettings } from "@/components/settings-provider"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatKm } from "@/lib/format"
import type { Team } from "@/lib/teams"
import { truckModels } from "@/lib/trucks"

const shortMonth = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  timeZone: "UTC",
})
const longMonth = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

function lastTwelveMonths(today: string) {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7)) - 1
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 11 + index, 1))
    return {
      key: date.toISOString().slice(0, 7),
      short: shortMonth.format(date),
      long: longMonth.format(date),
    }
  })
}

/** Plus petit pas « rond » qui couvre la valeur en 4 graduations au plus. */
function niceStep(max: number) {
  const raw = Math.max(max, 1) / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw)!
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0)
}

function trips(count: number) {
  return `${count} trajet${count > 1 ? "s" : ""}`
}

type MonthTotal = { key: string; short: string; long: string; km: number }

function MonthlyChart({ months }: { months: MonthTotal[] }) {
  const max = Math.max(...months.map(({ km }) => km))
  const step = niceStep(max)
  const tickCount = Math.max(1, Math.ceil(max / step))
  const top = step * tickCount
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * step)

  return (
    <>
      <div
        className="mt-6 flex h-64 gap-3"
        role="group"
        aria-label="Kilomètres par mois"
      >
        <div
          aria-hidden
          className="relative mb-7 w-12 text-right text-[0.8125rem] text-muted-foreground tabular-nums"
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 leading-none"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              {formatKm(tick)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          <div aria-hidden className="absolute inset-x-0 top-0 bottom-7">
            {ticks.map((tick) => (
              <div
                key={tick}
                className={cn(
                  "absolute inset-x-0 border-t",
                  tick === 0 && "border-foreground/30"
                )}
                style={{ bottom: `${(tick / top) * 100}%` }}
              />
            ))}
          </div>
          <div className="relative flex h-full">
            {months.map((month) => (
              <div
                key={month.key}
                tabIndex={0}
                role="img"
                aria-label={`${month.long} : ${formatKm(month.km)} km`}
                className="group/bar relative flex flex-1 flex-col rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="relative flex flex-1 items-end justify-center">
                  <div
                    className="relative w-[60%] max-w-6 rounded-t bg-primary transition-opacity group-hover/bar:opacity-80"
                    style={{ height: `${(month.km / top) * 100}%` }}
                  >
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-md bg-foreground px-2.5 py-1.5 text-[0.8125rem] font-semibold whitespace-nowrap text-background tabular-nums group-hover/bar:block group-focus-visible/bar:block">
                      {formatKm(month.km)} km
                    </span>
                  </div>
                </div>
                <span className="h-7 pt-2 text-center text-[0.8125rem] leading-none text-muted-foreground max-sm:text-[0.6875rem]">
                  <span className="sm:hidden">{month.short.slice(0, 1)}</span>
                  <span className="max-sm:hidden">{month.short}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer rounded-sm font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Voir les chiffres
        </summary>
        <table className="mt-3 w-full max-w-sm">
          <thead className="sr-only">
            <tr>
              <th>Mois</th>
              <th>Kilomètres</th>
            </tr>
          </thead>
          <tbody>
            {months.map((month) => (
              <tr key={month.key} className="border-b">
                <td className="py-1.5 first-letter:uppercase">{month.long}</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">
                  {formatKm(month.km)} km
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}

type Ranked = {
  key: string
  label: string
  km: number
  count: number
  image?: string
  team?: Team
}

function Ranking({ items }: { items: Ranked[] }) {
  const max = Math.max(1, ...items.map(({ km }) => km))

  return (
    <ol className="mt-5 grid gap-5">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-4">
          {item.image && (
            <Image
              src={item.image}
              alt=""
              width={1418}
              height={631}
              sizes="72px"
              className="h-auto w-[4.5rem] shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                {item.team && <TeamSwatch team={item.team} />}
                <span className="truncate">{item.label}</span>
              </span>
              <span className="whitespace-nowrap tabular-nums">
                <span className="font-semibold">{formatKm(item.km)} km</span>
                <span className="ml-2 text-sm text-muted-foreground">
                  {trips(item.count)}
                </span>
              </span>
            </div>
            <div
              aria-hidden
              className="mt-2 h-2.5 rounded-r bg-primary"
              style={{ width: `${(item.km / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  )
}

export function FleetStatistics() {
  const { allTrucks: trucks } = useTrucks()
  const { teamInfo } = useSettings()
  const today = useToday()
  const [ranking, setRanking] = React.useState("camion")
  if (!today) return null

  const months = lastTwelveMonths(today)
  const firstMonth = months[0]!.key
  // Un trajet compte le mois de son retour, quand le kilométrage est relevé.
  const done = trucks.flatMap((truck) =>
    truck.trips
      .filter(
        (trip) => trip.endKm !== null && trip.to.slice(0, 7) >= firstMonth
      )
      .map((trip) => ({
        truckId: truck.id,
        month: trip.to.slice(0, 7),
        team: trip.team,
        km: trip.endKm! - trip.startKm,
      }))
  )

  const total = (items: typeof done) => ({
    km: sum(items.map(({ km }) => km)),
    count: items.length,
  })
  const byKm = (a: Ranked, b: Ranked) => b.km - a.km

  const monthTotals = months.map((month) => ({
    ...month,
    km: total(done.filter((trip) => trip.month === month.key)).km,
  }))
  const truckRanking = trucks
    .filter(
      ({ id, archived }) =>
        !archived || done.some(({ truckId }) => truckId === id)
    )
    .map((truck) => ({
      key: truck.id,
      label: truck.name,
      image: truckModels[truck.model].image,
      ...total(done.filter((trip) => trip.truckId === truck.id)),
    }))
    .sort(byKm)
  const teamRanking = [...new Set(done.map((trip) => trip.team))]
    .map((team) => ({
      key: team,
      label: teamInfo(team).label,
      team,
      ...total(done.filter((trip) => trip.team === team)),
    }))
    .sort(byKm)
  const overall = total(done)

  return (
    <>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">
        12 derniers mois, trajets terminés
      </p>
      <section className="mt-7">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 className="text-lg font-bold tracking-tight">
            Kilomètres par mois
          </h2>
          <p className="text-[0.9375rem]">
            <span className="text-2xl font-bold tracking-tight">
              {formatKm(overall.km)} km
            </span>{" "}
            en {trips(overall.count)}
          </p>
        </div>
        <MonthlyChart months={monthTotals} />
      </section>
      <section className="mt-10 border-t pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight">Classement</h2>
          <Select
            aria-label="Classer par"
            className="w-48"
            value={ranking}
            onChange={(event) => setRanking(event.target.value)}
          >
            <option value="camion">Par camion</option>
            <option value="equipe">Par équipe</option>
          </Select>
        </div>
        <Ranking items={ranking === "camion" ? truckRanking : teamRanking} />
      </section>
    </>
  )
}
