const numberFormat = new Intl.NumberFormat("fr-FR")

// L'espace fine du format français est trop serrée en gras : espace normale insécable.
export function formatKm(value: number) {
  return numberFormat.format(value).replace(/\u202f/g, "\u00a0")
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** Dates au format AAAA-MM-JJ. */
export function formatDate(date: string) {
  return dateFormat.format(new Date(date))
}

export function formatPeriod(from: string, to: string) {
  // Les espaces autour du tiret varient selon le navigateur et le serveur.
  return dateFormat
    .formatRange(new Date(from), new Date(to))
    .replace(/[\u2009\u202f]/g, " ")
}

const listFormat = new Intl.ListFormat("fr-FR")

/** « Camion 1, Camion 2 et Camion 3 » */
export function formatList(items: string[]) {
  return listFormat.format(items)
}

const DAY = 86_400_000

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10)
}

/** Nombre de jours entre deux dates AAAA-MM-JJ (négatif si la date est passée). */
export function daysBetween(today: string, date: string) {
  return Math.round((Date.parse(date) - Date.parse(today)) / DAY)
}

/** Sans majuscules ni accents, pour la recherche. */
export function plainText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}
