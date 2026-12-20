/** Équipes et couleurs du planning Excel de la fédération. */
export const teams = {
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
} as const

export type Team = keyof typeof teams

export const teamNames = Object.keys(teams) as Team[]
