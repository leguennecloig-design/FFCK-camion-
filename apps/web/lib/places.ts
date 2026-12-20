import type { Trip, Truck } from "@/lib/trucks"

/** Longitude puis latitude. */
export type Coordinates = [number, number]

// Lieux d'exemple. Dans l'app, les coordonnées viendront du téléphone au scan du QR code.
const coordinates: Record<string, Coordinates> = {
  "Vaires-sur-Marne": [2.638, 48.863],
  "Cesson-Sévigné": [-1.605, 48.119],
  Toulouse: [1.444, 43.605],
  Pau: [-0.352, 43.289],
  "Bourg-Saint-Maurice": [6.769, 45.617],
  "L’Argentière-la-Bessée": [6.558, 44.795],
}

export type TruckLocation = {
  truck: Truck
  /** Trajet en cours si le camion est pris. */
  trip: Trip | null
  place: string | null
  coordinates: Coordinates | null
}

/** Destination déclarée si le camion est pris, sinon dernière position enregistrée. */
export function locateTruck(truck: Truck): TruckLocation {
  const trip = truck.trips.find((candidate) => candidate.endKm === null) ?? null
  const place = trip?.place ?? truck.position
  return {
    truck,
    trip,
    place,
    coordinates:
      (place && coordinates[place]) ||
      (!trip && truck.positionCoordinates) ||
      null,
  }
}
