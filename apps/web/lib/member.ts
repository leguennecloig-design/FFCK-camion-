import type { Team } from "@/lib/teams"

/** Maquette : le membre connecté, en attendant les comptes. */
export const currentMember = {
  name: "Membre A",
  club: "Club exemple 1",
  team: "DES" as Team,
}

export const memberActions = [
  "Stage",
  "Compétition",
  "Entraînement",
  "Transport de matériel",
  "Autre",
] as const

/** Heure actuelle au format HH:MM. */
export function nowTime() {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}
