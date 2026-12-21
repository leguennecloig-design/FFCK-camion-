import type { Coordinates } from "@/lib/places"
import type { Team } from "@/lib/teams"

export type TruckStatus = "disponible" | "pris" | "maintenance"

export const truckModels = {
  master: { label: "Renault Master", image: "/modeles/master.webp" },
  trafic: { label: "Renault Trafic", image: "/modeles/trafic.webp" },
  ducato: { label: "Fiat Ducato", image: "/modeles/ducato.webp" },
  tourneo: { label: "Ford Tourneo", image: "/modeles/tourneo.webp" },
  // Pas encore de photo de ces modèles : on montre le véhicule le plus proche.
  sprinter: { label: "Mercedes Sprinter", image: "/modeles/master.webp" },
  daily: { label: "Iveco Daily", image: "/modeles/master.webp" },
  verso: { label: "Toyota Proace Verso", image: "/modeles/trafic.webp" },
} as const

export type TruckModel = keyof typeof truckModels

export const sites = [
  "Vaires-sur-Marne",
  "Toulouse",
  "Pau",
  "Cesson-Sévigné",
] as const

export type Site = (typeof sites)[number]

export type Trip = {
  id: string
  driver: string
  /** Facultatif : un conducteur n'a ni compte ni e-mail. */
  driverEmail?: string
  /** Réservation à l'origine du trajet, s'il y en a une. */
  reservationId?: string
  action: string
  team: Team
  /** null pour une course sans destination précise. */
  place: string | null
  from: string
  /** Date de retour prévue si le camion est encore dehors. */
  to: string
  startTime: string
  /** null tant que le camion n'est pas rendu. */
  endTime: string | null
  startKm: number
  /** Dernier relevé connu au départ, gardé seulement si le compteur affichait autre chose. */
  previousKm?: number
  /** null tant que le camion n'est pas rendu. */
  endKm: number | null
  startPlace: string
  endPlace: string | null
}

export type Service = {
  /** Donné à l'enregistrement. */
  id?: string
  date: string
  label: string
  mileage: number
  garage: string
}

export type Issue = {
  /** Donné à l'enregistrement. */
  id?: string
  date: string
  description: string
  author: string
  status: IssueStatus
  /** Adresse de la photo, si le conducteur en a joint une. */
  photo: string | null
  /** Saisi par l'admin : inutile de le prévenir. */
  manual?: true
}

export const issueStatuses = ["ouvert", "en cours", "réglé"] as const

export type IssueStatus = (typeof issueStatuses)[number]

export const issueLabels: Record<IssueStatus, string> = {
  ouvert: "À traiter",
  "en cours": "En cours",
  réglé: "Réglé",
}

/** Période où le camion ne peut pas rouler : CT, révision, panne… */
export type Downtime = {
  /** Donné à l'enregistrement. */
  id?: string
  from: string
  to: string
  reason: string
}

export const documentTypes = [
  "Carte grise",
  "Attestation d’assurance",
  "Constat amiable",
] as const

export type TruckDocument = {
  type: (typeof documentTypes)[number]
  addedOn: string | null
  expiresOn: string | null
  /** Adresse du fichier ajouté. */
  file: string | null
}

export type Truck = {
  id: string
  name: string
  model: TruckModel
  /** Site de rattachement. */
  site: Site
  seats: number | null
  /** Personne qui suit le camion au quotidien. */
  referent: string | null
  tollBadge: string | null
  plate: string
  mileage: number
  status: TruckStatus
  position: string | null
  /** Point GPS envoyé par le téléphone au retour, s'il a été partagé. */
  positionCoordinates?: Coordinates | null
  inspectionDue: string | null
  pollutionDue: string | null
  insuranceDue: string | null
  nextServiceKm: number | null
  nextServiceDate: string | null
  trips: Trip[]
  services: Service[]
  issues: Issue[]
  downtimes: Downtime[]
  documents: TruckDocument[]
  /** Retiré de la flotte : son carnet de bord et ses statistiques restent. */
  archived?: true
}

/** « Stage à Pau », ou « Petite course » sans destination. */
export function tripTitle({ action, place }: Pick<Trip, "action" | "place">) {
  return place ? `${action} à ${place}` : action
}

export function findCurrentTrip(truck: Truck) {
  return truck.trips.find((trip) => trip.endKm === null)
}

/** L'immobilisation en cours ce jour-là, s'il y en a une. */
export function findDowntime(truck: Truck, day: string) {
  return truck.downtimes.find(({ from, to }) => from <= day && to >= day)
}

/** Retire une immobilisation ; le camion redevient disponible si rien d'autre ne le bloque. */
export function endDowntime(
  truck: Truck,
  downtime: Downtime,
  today: string
): Partial<Truck> {
  const downtimes = truck.downtimes.filter((other) => other !== downtime)
  const free =
    truck.status === "maintenance" &&
    downtime.from <= today &&
    downtime.to >= today &&
    !findDowntime({ ...truck, downtimes }, today)
  return { downtimes, ...(free && { status: "disponible" }) }
}

/** Ce que l'admin saisit dans le formulaire. */
export type TruckValues = Pick<
  Truck,
  | "name"
  | "model"
  | "site"
  | "seats"
  | "referent"
  | "tollBadge"
  | "plate"
  | "mileage"
  | "inspectionDue"
  | "pollutionDue"
  | "insuranceDue"
  | "nextServiceKm"
  | "nextServiceDate"
>

export function createTruck(id: string, values: TruckValues): Truck {
  return {
    ...values,
    id,
    status: "disponible",
    position: null,
    trips: [],
    services: [],
    issues: [],
    downtimes: [],
    documents: documentTypes.map((type) => ({
      type,
      addedOn: null,
      expiresOn: null,
      file: null,
    })),
  }
}
