"use client"

import { cn } from "@workspace/ui/lib/utils"

import { useSettings } from "@/components/settings-provider"
import type { Team } from "@/lib/teams"

const shortMonth = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  timeZone: "UTC",
})

/** Feuille de calendrier avec le jour de départ, à la couleur de l'équipe. */
export function DateTile({
  date,
  team,
  muted = false,
}: {
  date: string
  team: Team
  muted?: boolean
}) {
  const { teamInfo } = useSettings()
  return (
    <span
      className={cn(
        "w-14 shrink-0 overflow-hidden rounded-lg border bg-card text-center",
        muted && "opacity-60 grayscale"
      )}
    >
      <span
        aria-hidden
        className="block h-2"
        style={{ backgroundColor: teamInfo(team).color }}
      />
      <span className="block pt-1 text-xl leading-tight font-bold tabular-nums">
        {Number(date.slice(8))}
      </span>
      <span className="block pb-1.5 text-xs text-muted-foreground">
        {shortMonth.format(new Date(date))}
      </span>
    </span>
  )
}
