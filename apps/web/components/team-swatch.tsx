"use client"

import { useSettings } from "@/components/settings-provider"
import type { Team } from "@/lib/teams"

/** Pastille à la couleur de l'équipe, la même que dans le planning. */
export function TeamSwatch({ team }: { team: Team }) {
  const { teamInfo } = useSettings()
  return (
    <span
      aria-hidden
      className="inline-block h-3.5 w-5 shrink-0 rounded-[4px] border border-foreground/20"
      style={{ backgroundColor: teamInfo(team).color }}
    />
  )
}

export function TeamLabel({ team }: { team: Team }) {
  const { teamInfo } = useSettings()
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <TeamSwatch team={team} />
      {teamInfo(team).label}
    </span>
  )
}
