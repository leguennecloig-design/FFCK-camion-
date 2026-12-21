"use client"

import { Bell, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { addDays, formatPeriod } from "@/lib/format"
import { truckModels } from "@/lib/trucks"

const STORAGE_KEY = "ffck-camions-deja-vu"

/** Ce que l'admin a déjà vu, gardé dans le navigateur. */
function readSeen(): Set<string> | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value ? new Set(JSON.parse(value) as string[]) : null
  } catch {
    return null
  }
}

function writeSeen(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Navigation privée : tant pis, la fenêtre reviendra.
  }
}

/** Petite fenêtre au retour dans l'app : nouvelles demandes et problèmes signalés depuis la dernière visite. */
export function WhatsNew() {
  const today = useToday()
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const { teamInfo } = useSettings()
  const [seen, setSeen] = React.useState<Set<string> | null>(null)
  const [visible, setVisible] = React.useState(false)
  const [leaving, setLeaving] = React.useState(false)

  const requests = reservations
    .filter((item) => item.status === "en attente" && !item.manual)
    .map((item) => ({ key: `demande-${item.id}`, item }))
  const issues = trucks.flatMap((truck) =>
    truck.issues
      .filter((issue) => issue.status === "ouvert")
      .map((issue) => ({
        key: `probleme-${truck.id}-${issue.date}-${issue.description}`,
        truck,
        issue,
      }))
  )

  // Au premier passage, on fait comme si l'admin avait tout vu jusqu'à avant-hier.
  React.useEffect(() => {
    if (!today || seen) return
    const stored = readSeen()
    const since = addDays(today, -1)
    const initial =
      stored ??
      new Set([
        ...requests
          .filter(({ item }) => item.requestedOn < since)
          .map(({ key }) => key),
        ...issues
          .filter(({ issue }) => issue.date < since)
          .map(({ key }) => key),
      ])
    setSeen(initial)
    const timer = setTimeout(() => setVisible(true), 900)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, à l'arrivée
  }, [today])

  if (!seen || !visible) return null
  const newRequests = requests.filter(({ key }) => !seen.has(key))
  const newIssues = issues.filter(({ key }) => !seen.has(key))
  if (newRequests.length + newIssues.length === 0) return null

  function close() {
    writeSeen([
      ...seen!,
      ...requests.map(({ key }) => key),
      ...issues.map(({ key }) => key),
    ])
    setLeaving(true)
    setTimeout(() => {
      setVisible(false)
      setSeen(readSeen())
      setLeaving(false)
    }, 200)
  }

  const count = newRequests.length
  const title =
    count > 0
      ? `${count} nouvelle${count > 1 ? "s" : ""} demande${count > 1 ? "s" : ""} de réservation`
      : `${newIssues.length} nouveau${newIssues.length > 1 ? "x" : ""} problème${newIssues.length > 1 ? "s" : ""} signalé${newIssues.length > 1 ? "s" : ""}`

  return (
    <aside
      role="dialog"
      aria-labelledby="whats-new-title"
      className={cn(
        "fixed inset-x-3 bottom-3 z-50 overflow-hidden rounded-2xl border bg-popover shadow-[0_24px_60px_-20px_rgb(16_32_64/0.45)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[25rem]",
        leaving
          ? "animate-out duration-200 fade-out slide-out-to-bottom-4"
          : "animate-in duration-500 zoom-in-95 fade-in slide-in-from-bottom-6"
      )}
    >
      <div className="flex items-start gap-3 bg-stage px-5 pt-5 pb-4">
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Bell
            aria-hidden
            className="size-5 motion-safe:animate-[ring_900ms_ease-in-out_600ms_2]"
          />
          <span className="absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full border-2 border-stage bg-status-alert text-[0.6875rem] font-bold text-white tabular-nums">
            {newRequests.length + newIssues.length}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">
            Depuis ta dernière visite
          </p>
          <h2
            id="whats-new-title"
            className="text-[1.0625rem] leading-snug font-bold tracking-tight"
          >
            {title}
          </h2>
        </div>
        <Button
          variant="ghost"
          className="-mt-1 -mr-2 size-9"
          aria-label="Fermer"
          onClick={close}
        >
          <X aria-hidden />
        </Button>
      </div>

      <ul className="max-h-64 overflow-y-auto px-5 py-2">
        {newRequests.map(({ key, item }, index) => (
          <li
            key={key}
            className="flex items-center gap-3 border-b py-2.5 last:border-0 motion-safe:animate-fade-up"
            style={{ animationDelay: `${700 + index * 90}ms` }}
          >
            <span
              aria-hidden
              className="h-9 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: teamInfo(item.team).color }}
            />
            <span className="min-w-0">
              <span className="block truncate text-[0.9375rem] font-semibold">
                {item.action} à {item.place}
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {formatPeriod(item.from, item.to)}, {item.requester}
              </span>
            </span>
          </li>
        ))}
        {newIssues.map(({ key, truck, issue }, index) => (
          <li
            key={key}
            className="flex items-center gap-3 border-b py-2.5 last:border-0 motion-safe:animate-fade-up"
            style={{
              animationDelay: `${700 + (newRequests.length + index) * 90}ms`,
            }}
          >
            <Image
              src={truckModels[truck.model].image}
              alt=""
              width={1418}
              height={631}
              sizes="48px"
              className="h-auto w-12 shrink-0"
            />
            <span className="min-w-0">
              <span className="block truncate text-[0.9375rem] font-semibold">
                {truck.name}, problème signalé
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {issue.description}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex gap-2 border-t px-5 py-4">
        <Button variant="outline" className="h-10 flex-1" onClick={close}>
          Plus tard
        </Button>
        <Button
          nativeButton={false}
          className="h-10 flex-1"
          render={
            <Link
              href={
                newRequests.length > 0
                  ? "/reservations"
                  : `/camions/${newIssues[0]!.truck.id}`
              }
            />
          }
          onClick={close}
        >
          {newRequests.length > 0 ? "Voir les demandes" : "Voir le camion"}
        </Button>
      </div>
    </aside>
  )
}
