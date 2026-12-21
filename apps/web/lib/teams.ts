/** Une discipline (ou équipe) et sa couleur dans le planning. */
export type TeamInfo = { label: string; color: string }

/** Code court de la discipline, tel qu'il apparaît dans le planning Excel. */
export type Team = string

export const unknownTeam: TeamInfo = {
  label: "Discipline supprimée",
  color: "#c4c8cf",
}
