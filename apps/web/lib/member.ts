import type { Team } from "@/lib/teams"

/** Pas de compte : l'e-mail suffit à retrouver ses demandes. */
export type Member = {
  name: string
  email: string
  /** Dernière équipe choisie, proposée d'office la fois suivante. */
  team?: Team
}

/** La même adresse, quelles que soient les majuscules ou les espaces. */
export function normalizeEmail(email: string) {
  return email.replace(/\s/g, "").toLowerCase()
}

export function isEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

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
