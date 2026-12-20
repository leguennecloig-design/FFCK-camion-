import { addDays } from "@/lib/format"
import type { Team } from "@/lib/teams"
import type { Truck } from "@/lib/trucks"

export type ReservationStatus = "en attente" | "acceptée" | "refusée"

export type Reservation = {
  id: string
  requester: string
  club: string
  /** null si le demandeur n'a pas de préférence. */
  truckId: string | null
  trailerId: string | null
  from: string
  to: string
  action: string
  team: Team
  place: string
  status: ReservationStatus
  requestedOn: string
  refusalReason: string | null
  /** Ajoutée directement par le chef des camions, sans demande. */
  manual?: boolean
}

export type BookingKind =
  "terminé" | "en cours" | "à venir" | "en attente" | "immobilisé"

/** Une période d'occupation d'un camion ou d'une remorque, quelle que soit son origine. */
export type Booking = {
  id: string
  truckId: string | null
  trailerId: string | null
  from: string
  to: string
  title: string
  place: string
  /** null pour une immobilisation. */
  team: Team | null
  person: string | null
  kind: BookingKind
}

/** Réunit les trajets, les immobilisations et les réservations non refusées. */
export function getBookings(
  trucks: Truck[],
  reservations: Reservation[]
): Booking[] {
  const perTruck = trucks.flatMap((truck): Booking[] => [
    ...truck.trips.map((trip) => ({
      id: `${truck.id}-${trip.from}`,
      truckId: truck.id,
      trailerId: null,
      from: trip.from,
      to: trip.to,
      title: `${trip.action} à ${trip.place}`,
      place: trip.place,
      team: trip.team,
      person: trip.driver,
      kind: trip.endKm === null ? ("en cours" as const) : ("terminé" as const),
    })),
    ...truck.downtimes.map((downtime, index) => ({
      id: `${truck.id}-arret-${index}`,
      truckId: truck.id,
      trailerId: null,
      from: downtime.from,
      to: downtime.to,
      title: downtime.reason,
      place: downtime.reason,
      team: null,
      person: null,
      kind: "immobilisé" as const,
    })),
  ])
  const requested = reservations
    .filter((reservation) => reservation.status !== "refusée")
    .map((reservation): Booking => ({
      id: reservation.id,
      truckId: reservation.truckId,
      trailerId: reservation.trailerId,
      from: reservation.from,
      to: reservation.to,
      title: `${reservation.action} à ${reservation.place}`,
      place: reservation.place,
      team: reservation.team,
      person: reservation.requester,
      kind: reservation.status === "acceptée" ? "à venir" : "en attente",
    }))
  return [...perTruck, ...requested]
}

/** Ce qui occupe déjà le camion ou la remorque sur ces dates (hors demandes en attente). */
export function findConflict(
  bookings: Booking[],
  resource: "truckId" | "trailerId",
  id: string,
  from: string,
  to: string
) {
  return bookings.find(
    (booking) =>
      booking[resource] === id &&
      booking.kind !== "en attente" &&
      booking.from <= to &&
      booking.to >= from
  )
}

export type DayLoad = {
  date: string
  /** Camions ni réservés ni immobilisés. */
  free: number
  /** Demandes en attente ce jour-là. */
  pending: number
  /** Plus de demandes que de camions libres. */
  overloaded: boolean
}

export function getDayLoad(
  trucks: Truck[],
  bookings: Booking[],
  date: string
): DayLoad {
  const active = bookings.filter(
    (booking) => booking.from <= date && booking.to >= date
  )
  const busy = new Set(
    active
      .filter((booking) => booking.kind !== "en attente")
      .map((booking) => booking.truckId)
  )
  const free = trucks.filter((truck) => !busy.has(truck.id)).length
  const pending = active.filter(
    (booking) => booking.kind === "en attente"
  ).length
  return { date, free, pending, overloaded: pending > free }
}

/** Périodes à venir où il y a plus de demandes que de camions libres. */
export function findOverloads(
  trucks: Truck[],
  bookings: Booking[],
  today: string
) {
  const last = bookings
    .filter((booking) => booking.kind === "en attente")
    .reduce((max, booking) => (booking.to > max ? booking.to : max), "")

  const periods: { from: string; to: string; missing: number }[] = []
  for (let date = today; date <= last; date = addDays(date, 1)) {
    const load = getDayLoad(trucks, bookings, date)
    if (!load.overloaded) continue
    const missing = load.pending - load.free
    const current = periods.at(-1)
    if (current && addDays(current.to, 1) === date) {
      current.to = date
      current.missing = Math.max(current.missing, missing)
    } else {
      periods.push({ from: date, to: date, missing })
    }
  }
  return periods
}
