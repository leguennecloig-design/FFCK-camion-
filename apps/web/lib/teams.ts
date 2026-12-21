/** Une discipline (ou équipe) et sa couleur dans le planning. */
export type TeamInfo = { label: string; color: string; ink: string }

/** Code court de la discipline, tel qu'il apparaît dans le planning Excel. */
export type Team = string

/** Équipes et couleurs du planning Excel de la fédération. L'admin peut en ajouter. */
export const defaultTeams: Record<Team, TeamInfo> = {
  "CEL & PARA": {
    label: "Course en ligne et para",
    color: "#5b9bd5",
    ink: "#111",
  },
  "CEL U23/U18": {
    label: "Course en ligne U23/U18",
    color: "#bdd7ee",
    ink: "#111",
  },
  HOPES: { label: "Hopes", color: "#ddebf7", ink: "#111" },
  SLALOM: { label: "Slalom", color: "#ffff00", ink: "#111" },
  "SLALOM U23/U18": { label: "Slalom U23/U18", color: "#ffc000", ink: "#111" },
  KAP: { label: "Kayak-polo", color: "#c65911", ink: "#fff" },
  DES: { label: "Descente", color: "#70ad47", ink: "#111" },
  MAR: { label: "Marathon", color: "#000000", ink: "#fff" },
  AUTRES: { label: "Autres", color: "#7030a0", ink: "#fff" },
}

export const defaultActions = [
  "Stage",
  "Compétition",
  "Entraînement",
  "Transport de matériel",
  "Autre",
]

/** Texte noir ou blanc selon la clarté de la couleur de fond. */
export function inkFor(color: string) {
  const [r, g, b] = [1, 3, 5].map(
    (start) => parseInt(color.slice(start, start + 2), 16) / 255
  ) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#111" : "#fff"
}

export const unknownTeam: TeamInfo = {
  label: "Discipline supprimée",
  color: "#c4c8cf",
  ink: "#111",
}
