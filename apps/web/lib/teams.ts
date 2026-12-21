/** Une discipline (ou équipe) et sa couleur dans le planning. */
export type TeamInfo = { label: string; color: string }

/** Code court de la discipline, tel qu'il apparaît dans le planning Excel. */
export type Team = string

/**
 * Équipes du planning Excel. Les couleurs sont choisies pour rester distinctes entre elles,
 * y compris pour un daltonien ; le rouge est réservé au manque de camions.
 */
export const defaultTeams: Record<Team, TeamInfo> = {
  "CEL & PARA": {
    label: "Course en ligne et para",
    color: "#114db7",
  },
  "CEL U23/U18": {
    label: "Course en ligne U23/U18",
    color: "#52bfde",
  },
  HOPES: { label: "Hopes", color: "#8c67e6" },
  SLALOM: { label: "Slalom", color: "#eecf28" },
  "SLALOM U23/U18": { label: "Slalom U23/U18", color: "#ee8625" },
  KAP: { label: "Kayak-polo", color: "#e25398" },
  DES: { label: "Descente", color: "#367f35" },
  MAR: { label: "Marathon", color: "#1f2734" },
  AUTRES: { label: "Autres", color: "#6a4320" },
}

export const defaultActions = [
  "Stage",
  "Compétition",
  "Entraînement",
  "Transport de matériel",
  "Autre",
]

export const unknownTeam: TeamInfo = {
  label: "Discipline supprimée",
  color: "#c4c8cf",
}
