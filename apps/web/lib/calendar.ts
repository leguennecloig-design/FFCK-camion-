import { addDays, daysBetween, formatPeriod } from "@/lib/format"

export type CalendarView = "annee" | "trimestre" | "mois" | "semaine"

export const calendarViews: Record<
  CalendarView,
  {
    label: string
    previous: string
    next: string
    /** Largeur minimale d'un jour, en rem. */
    dayWidth: number
    /** Le nom tient-il dans une barre de ce nombre de jours ? */
    fits: (label: string, days: number) => boolean
  }
> = {
  annee: {
    label: "Vue globale (année)",
    previous: "Année précédente",
    next: "Année suivante",
    dayWidth: 0.15,
    fits: () => false,
  },
  trimestre: {
    label: "Trimestre",
    previous: "Trimestre précédent",
    next: "Trimestre suivant",
    dayWidth: 0.6,
    fits: (label, days) => label.length * 7 + 18 <= days * 10,
  },
  mois: {
    label: "Mois",
    previous: "Mois précédent",
    next: "Mois suivant",
    dayWidth: 1.75,
    fits: (_label, days) => days > 1,
  },
  semaine: {
    label: "Semaine",
    previous: "Semaine précédente",
    next: "Semaine suivante",
    dayWidth: 4.5,
    fits: () => true,
  },
}

export type Day = {
  date: string
  number: number
  weekday: string
  weekend: boolean
  monday: boolean
}

export type Month = {
  /** Premier jour du mois. */
  date: string
  name: string
  /** Position du premier jour dans la période, à partir de 0. */
  index: number
  length: number
}

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("fr-FR", {
    ...options,
    timeZone: "UTC",
  })
  return (date: string) => format.format(new Date(date))
}
const monthAndYear = formatter({ month: "long", year: "numeric" })
const monthName = formatter({ month: "long" })
const narrowWeekday = formatter({ weekday: "narrow" })
const shortWeekday = formatter({ weekday: "short" })

/** Premier jour du mois situé à `offset` mois de la date. */
function firstOfMonth(date: string, offset = 0) {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7)) - 1
  return new Date(Date.UTC(year, month + offset, 1)).toISOString().slice(0, 10)
}

const monthCounts = { annee: 12, trimestre: 3, mois: 1 }

/** Premier jour de la semaine, du mois, du trimestre ou de l'année. */
function getStart(view: CalendarView, date: string) {
  if (view === "semaine") {
    return addDays(date, -((new Date(date).getUTCDay() + 6) % 7))
  }
  const monthIndex = Number(date.slice(5, 7)) - 1
  return firstOfMonth(date, -(monthIndex % monthCounts[view]))
}

/** Début de la période suivante (1) ou précédente (-1). */
export function shiftPeriod(
  view: CalendarView,
  date: string,
  direction: 1 | -1
) {
  const start = getStart(view, date)
  return view === "semaine"
    ? addDays(start, 7 * direction)
    : firstOfMonth(start, monthCounts[view] * direction)
}

export function getPeriod(view: CalendarView, date: string) {
  const from = getStart(view, date)
  const to = addDays(shiftPeriod(view, date, 1), -1)
  const length = daysBetween(from, to) + 1

  const days = Array.from({ length }, (_, index): Day => {
    const day = addDays(from, index)
    const weekday = new Date(day).getUTCDay()
    return {
      date: day,
      number: Number(day.slice(8)),
      weekday: view === "semaine" ? shortWeekday(day) : narrowWeekday(day),
      weekend: weekday % 6 === 0,
      monday: weekday === 1,
    }
  })

  const months: Month[] = []
  days.forEach((day, index) => {
    if (index === 0 || day.number === 1) {
      months.push({
        date: day.date,
        name: monthName(day.date),
        index,
        length: 0,
      })
    }
    months[months.length - 1]!.length += 1
  })

  const title = {
    annee: from.slice(0, 4),
    trimestre: `${monthName(from)} à ${monthAndYear(to)}`,
    mois: monthAndYear(from),
    semaine: formatPeriod(from, to),
  }[view]

  return { from, to, days, months, title }
}

export type Period = ReturnType<typeof getPeriod>
