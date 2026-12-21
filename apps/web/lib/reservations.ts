import { addDays } from "@/lib/format"
import type { Team } from "@/lib/teams"
import { tripTitle, type Truck } from "@/lib/trucks"

export type ReservationStatus = "en attente" | "acceptée" | "refusée"

export type Reservation = {
  id: string
  requester: string
  /** Relie la demande à la personne ; null si le chef des camions l'a ajoutée. */
  email: string | null
  /** Camions attribués ; avant l'accord, ceux que le demandeur préfère. */
  truckIds: string[]
  /** Nombre de camions demandés. */
  truckCount: number
  /** Au plus une par camion. */
  trailerIds: string[]
  from: string
  to: string
  action: string
  team: Team
  place: string
  status: ReservationStatus
  requestedOn: string
  refusalReason: string | null
  /** Qui l'a ajoutée directement, sans passer par une demande. */
  author?: { name: string; email: string }
}

export type BookingKind =
  "terminé" | "en cours" | "à venir" | "en attente" | "immobilisé"

/** Une période d'occupation d'un camion ou d'une remorque, quelle que soit son origine. */
export type Booking = {
  id: string
  /** Commun aux camions d'une même réservation. */
  group: string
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

/**
 * Le trajet fait avec ce camion pour cette réservation, en cours ou terminé.
 * Pris en avance puis rendu avant le premier jour, le camion reste réservé.
 */
export function findReservationTrip(
  truck: Truck,
  reservation: Pick<Reservation, "id" | "from">
) {
  return truck.trips.find(
    (trip) =>
      trip.reservationId === reservation.id &&
      (trip.endKm === null || trip.to >= reservation.from)
  )
}

/**
 * Réunit les trajets, les immobilisations et les réservations non refusées.
 * Dès que le camion est pris, son trajet remplace la réservation, remorque comprise.
 */
export function getBookings(
  trucks: Truck[],
  reservations: Reservation[],
  today: string | null
): Booking[] {
  const trailerFor = (truckId: string, reservationId?: string) => {
    const reservation = reservations.find(({ id }) => id === reservationId)
    const index = reservation?.truckIds.indexOf(truckId) ?? -1
    return reservation?.trailerIds[index] ?? null
  }
  const perTruck = trucks.flatMap((truck): Booking[] => [
    ...truck.trips.map((trip) => ({
      id: `${truck.id}-${trip.id}`,
      group: `${truck.id}-${trip.id}`,
      truckId: truck.id,
      trailerId: trailerFor(truck.id, trip.reservationId),
      from: trip.from,
      // En retard, le camion reste occupé tant qu'il n'est pas rendu.
      to: trip.endKm === null && today && today > trip.to ? today : trip.to,
      title: tripTitle(trip),
      place: trip.place ?? trip.action,
      team: trip.team,
      person: trip.driver,
      kind: trip.endKm === null ? ("en cours" as const) : ("terminé" as const),
    })),
    ...truck.downtimes.map((downtime, index) => ({
      id: `${truck.id}-arret-${index}`,
      group: `${truck.id}-arret-${index}`,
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
    .flatMap((reservation) => {
      const accepted = reservation.status === "acceptée"
      const length = accepted
        ? reservation.truckIds.length
        : reservation.truckCount
      return Array.from({ length }, (_, index): Booking => ({
        id: `${reservation.id}-${index}`,
        group: reservation.id,
        truckId: reservation.truckIds[index] ?? null,
        trailerId: reservation.trailerIds[index] ?? null,
        from: reservation.from,
        to: reservation.to,
        title: `${reservation.action} à ${reservation.place}`,
        place: reservation.place,
        team: reservation.team,
        person: reservation.requester,
        kind: accepted ? "à venir" : "en attente",
      })).filter(({ truckId }) => {
        const truck = trucks.find(({ id }) => id === truckId)
        return !truck || !findReservationTrip(truck, reservation)
      })
    })
  return [...perTruck, ...requested]
}

/** Dernier jour occupé, non compris si le véhicule est déjà rendu : il est libre dès son retour. */
function blocksOn(booking: Booking, date: string) {
  return booking.kind === "terminé" ? booking.to > date : booking.to >= date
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
      blocksOn(booking, from)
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
    (booking) => booking.from <= date && blocksOn(booking, date)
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
