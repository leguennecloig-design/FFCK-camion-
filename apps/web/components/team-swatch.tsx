import { teams, type Team } from "@/lib/teams"

/** Pastille à la couleur de l'équipe, la même que dans le planning. */
export function TeamSwatch({ team }: { team: Team }) {
  return (
    <span
      aria-hidden
      className="inline-block h-3.5 w-5 shrink-0 rounded-[4px] border border-foreground/20"
      style={{ backgroundColor: teams[team].color }}
    />
  )
}

export function TeamLabel({ team }: { team: Team }) {
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <TeamSwatch team={team} />
      {teams[team].label}
    </span>
  )
}
