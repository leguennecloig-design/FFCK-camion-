import { daysBetween, formatDate, formatKm, formatPeriod } from "@/lib/format"
import { findOverloads, type Booking } from "@/lib/reservations"
import { issueLabels, type Truck } from "@/lib/trucks"

/** On prévient un mois avant une échéance, ou 1 000 km avant une révision. */
const WARNING_DAYS = 30
const WARNING_KM = 1000

export type Due = { level: "urgent" | "proche"; text: string }

function days(count: number) {
  return `${count} jour${count > 1 ? "s" : ""}`
}

export function checkDate(today: string, date: string | null): Due | null {
  if (!date) return null
  const left = daysBetween(today, date)
  if (left < 0) return { level: "urgent", text: `Dépassé de ${days(-left)}` }
  if (left > WARNING_DAYS) return null
  return {
    level: "proche",
    text: left === 0 ? "Aujourd’hui" : `Dans ${days(left)}`,
  }
}

export function checkServiceKm(truck: Truck): Due | null {
  if (truck.nextServiceKm === null) return null
  const left = truck.nextServiceKm - truck.mileage
  if (left > WARNING_KM) return null
  return left > 0
    ? { level: "proche", text: `Dans ${formatKm(left)} km` }
    : { level: "urgent", text: "À faire maintenant" }
}

export type Alert = {
  id: string
  level: Due["level"]
  /** null si l'alerte concerne toute la flotte. */
  truck: Truck | null
  title: string
  detail: string
  href: string
}

export function getAlerts(
  trucks: Truck[],
  bookings: Booking[],
  today: string
): Alert[] {
  const overloads = findOverloads(trucks, bookings, today).map(
    ({ from, to, missing }): Alert => ({
      id: `manque-${from}`,
      level: "urgent",
      truck: null,
      title: `Il manque ${missing} camion${missing > 1 ? "s" : ""}`,
      detail: `${from === to ? formatDate(from) : formatPeriod(from, to)}, plus de demandes que de camions libres`,
      href: "/calendrier",
    })
  )

  const perTruck = trucks.flatMap((truck) => {
    const href = `/camions/${truck.id}`
    const dues: [string, Due | null][] = [
      ["Contrôle technique", checkDate(today, truck.inspectionDue)],
      ["Contrôle antipollution", checkDate(today, truck.pollutionDue)],
      ["Assurance", checkDate(today, truck.insuranceDue)],
      [
        "Révision",
        checkServiceKm(truck) ?? checkDate(today, truck.nextServiceDate),
      ],
      ...truck.documents.map((document): [string, Due | null] => [
        document.type,
        checkDate(today, document.expiresOn),
      ]),
    ]
    return [
      ...dues.flatMap(([label, due]): Alert[] =>
        due
          ? [
              {
                id: `${truck.id}-${label}`,
                level: due.level,
                truck,
                title: `${truck.name}, ${label.toLowerCase()}`,
                detail: due.text,
                href,
              },
            ]
          : []
      ),
      ...truck.issues
        .filter((issue) => issue.status !== "réglé")
        .map((issue): Alert => ({
          id: `${truck.id}-${issue.date}-${issue.description}`,
          level: issue.status === "ouvert" ? "urgent" : "proche",
          truck,
          title: `${truck.name}, problème technique signalé`,
          detail: `${issue.description} (${issueLabels[issue.status].toLowerCase()})`,
          href: "/problemes",
        })),
    ]
  })

  return [...overloads, ...perTruck].sort(
    (a, b) => Number(b.level === "urgent") - Number(a.level === "urgent")
  )
}
