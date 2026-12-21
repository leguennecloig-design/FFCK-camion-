import { exampleReservations, exampleTrucks } from "@/lib/example-data"
import { formatDate, formatKm, formatPeriod } from "@/lib/format"
import type { Reservation } from "@/lib/reservations"
import {
  tripTitle,
  type Issue,
  type IssueStatus,
  type Trip,
  type Truck,
} from "@/lib/trucks"

export const historyKinds = {
  réservation: "Réservations",
  qr: "QR code",
  problème: "Problèmes techniques",
  flotte: "Flotte",
  administration: "Administration",
} as const

export type HistoryKind = keyof typeof historyKinds

export type HistoryEntry = {
  id: string
  date: string
  /** HH:MM, null si l'heure n'est pas connue. */
  time: string | null
  kind: HistoryKind
  title: string
  detail: string
  /** Qui l'a fait. */
  actor: string
  truckIds: string[]
}

/** Ce qu'une action raconte ; la date, l'heure et l'auteur s'ajoutent à l'enregistrement. */
export type HistoryEvent = Pick<HistoryEntry, "kind" | "title" | "detail"> & {
  /** À préciser si ce n'est pas la personne identifiée : conducteur, auteur d'un signalement. */
  actor?: string
  truckIds?: string[]
}

export function reservationEvent(
  title: string,
  reservation: Omit<Reservation, "id">,
  extra?: string
): HistoryEvent {
  const { action, place, from, to, requester, truckIds } = reservation
  return {
    kind: "réservation",
    title,
    detail: [
      `${action} à ${place}`,
      formatPeriod(from, to),
      `pour ${requester}`,
      extra,
    ]
      .filter(Boolean)
      .join(", "),
    truckIds,
  }
}

function departure(trip: Trip): HistoryEvent {
  const parts = [`${formatKm(trip.startKm)} km au départ`]
  if (trip.previousKm !== undefined)
    parts.push(
      `compteur corrigé (${formatKm(trip.previousKm)} km au relevé précédent)`
    )
  return {
    kind: "qr",
    title: `Départ : ${tripTitle(trip)}`,
    detail: parts.join(", "),
    actor: trip.driver,
  }
}

function arrival(trip: Trip): HistoryEvent {
  const endKm = trip.endKm ?? trip.startKm
  return {
    kind: "qr",
    title: `Retour : ${tripTitle(trip)}`,
    detail: [
      `${formatKm(endKm)} km à l’arrivée`,
      `${formatKm(endKm - trip.startKm)} km parcourus`,
      trip.endPlace && `garé à ${trip.endPlace}`,
    ]
      .filter(Boolean)
      .join(", "),
    actor: trip.driver,
  }
}

function report(issue: Issue): HistoryEvent {
  return {
    kind: "problème",
    title: "Problème technique signalé",
    detail: issue.description,
    actor: issue.author,
  }
}

const issueTitles: Record<IssueStatus, string> = {
  ouvert: "Problème technique remis à traiter",
  "en cours": "Problème technique pris en charge",
  réglé: "Problème technique réglé",
}

const fieldLabels: Partial<Record<keyof Truck, string>> = {
  name: "nom",
  model: "modèle",
  site: "site",
  seats: "places",
  referent: "référent",
  tollBadge: "badge de télépéage",
  plate: "plaque",
  mileage: "kilométrage",
  inspectionDue: "contrôle technique",
  pollutionDue: "contrôle pollution",
  insuranceDue: "assurance",
  nextServiceKm: "prochain entretien (km)",
  nextServiceDate: "prochain entretien (date)",
}

/** Traduit une modification de camion en lignes d'historique. */
export function truckEvents(
  before: Truck,
  values: Partial<Truck>,
  today: string
): HistoryEvent[] {
  const events: HistoryEvent[] = []

  for (const trip of values.trips ?? []) {
    const old = before.trips.find(({ id }) => id === trip.id)
    if (!old) events.push(departure(trip))
    else if (old.endKm === null && trip.endKm !== null)
      events.push(arrival(trip))
  }

  const issues = values.issues ?? before.issues
  const added = issues.length - before.issues.length
  issues.forEach((issue, index) => {
    if (index < added) events.push(report(issue))
    else {
      const old = before.issues[index - added]
      if (old && old.status !== issue.status)
        events.push({
          kind: "problème",
          title: issueTitles[issue.status],
          detail: issue.description,
        })
    }
  })

  const downtimes = values.downtimes ?? before.downtimes
  for (const downtime of downtimes) {
    if (before.downtimes.includes(downtime)) continue
    events.push({
      kind: "flotte",
      title: "Camion immobilisé",
      detail: `${downtime.reason}, ${formatPeriod(downtime.from, downtime.to)}`,
    })
  }
  for (const downtime of before.downtimes) {
    if (downtimes.includes(downtime)) continue
    events.push({
      kind: "flotte",
      title:
        downtime.from > today
          ? "Immobilisation annulée"
          : "Camion remis en service",
      detail: downtime.reason,
    })
  }

  for (const service of values.services ?? []) {
    if (before.services.includes(service)) continue
    events.push({
      kind: "flotte",
      title: "Entretien ajouté",
      detail: `${service.label}, ${formatDate(service.date)}, ${formatKm(service.mileage)} km`,
    })
  }

  values.documents?.forEach((document, index) => {
    if (document === before.documents[index]) return
    events.push({
      kind: "flotte",
      title: "Document ajouté",
      detail: document.type,
    })
  })

  // Le reste vient du formulaire de la fiche : le nom y est toujours présent.
  if (values.name !== undefined) {
    const changed = (Object.keys(fieldLabels) as (keyof Truck)[]).filter(
      (field) => field in values && values[field] !== before[field]
    )
    if (changed.length > 0)
      events.push({
        kind: "flotte",
        title: "Fiche du camion modifiée",
        detail: changed.map((field) => fieldLabels[field]).join(", "),
      })
  }

  return events.map((event) => ({ ...event, truckIds: [before.id] }))
}

function past(
  id: string,
  event: HistoryEvent,
  date: string,
  time: string | null,
  actor: string,
  truckIds: string[]
): HistoryEntry {
  return { ...event, id, date, time, actor, truckIds }
}

/** Ce que les données d'exemple racontent déjà : trajets, signalements et demandes. */
export const exampleHistory: HistoryEntry[] = [
  ...exampleTrucks.flatMap((truck) => [
    ...truck.trips.flatMap((trip) => [
      past(
        `${truck.id}-${trip.id}-depart`,
        departure(trip),
        trip.from,
        trip.startTime,
        trip.driver,
        [truck.id]
      ),
      ...(trip.endKm === null
        ? []
        : [
            past(
              `${truck.id}-${trip.id}-retour`,
              arrival(trip),
              trip.to,
              trip.endTime,
              trip.driver,
              [truck.id]
            ),
          ]),
    ]),
    ...truck.issues.map((issue, index) =>
      past(
        `${truck.id}-probleme-${index}`,
        report(issue),
        issue.date,
        null,
        issue.author,
        [truck.id]
      )
    ),
  ]),
  ...exampleReservations.map((reservation) =>
    past(
      `${reservation.id}-demande`,
      reservationEvent("Demande envoyée", reservation),
      reservation.requestedOn,
      null,
      reservation.requester,
      reservation.truckIds
    )
  ),
]
