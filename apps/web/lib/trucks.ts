import type { Coordinates } from "@/lib/places"
import type { Team } from "@/lib/teams"

export type TruckStatus = "disponible" | "pris" | "maintenance"

export const truckModels = {
  master: { label: "Renault Master", image: "/modeles/master.webp" },
  trafic: { label: "Renault Trafic", image: "/modeles/trafic.webp" },
  ducato: { label: "Fiat Ducato", image: "/modeles/ducato.webp" },
  tourneo: { label: "Ford Tourneo", image: "/modeles/tourneo.webp" },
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
  driver: string
  action: string
  team: Team
  place: string
  from: string
  /** Date de retour prévue si le camion est encore dehors. */
  to: string
  startTime: string
  /** null tant que le camion n'est pas rendu. */
  endTime: string | null
  startKm: number
  /** null tant que le camion n'est pas rendu. */
  endKm: number | null
  startPlace: string
  endPlace: string | null
}

export type Service = {
  date: string
  label: string
  mileage: number
  garage: string
}

export type Issue = {
  date: string
  description: string
  author: string
  status: IssueStatus
  /** Adresse de la photo, si le conducteur en a joint une. */
  photo: string | null
}

export const issueStatuses = ["ouvert", "en cours", "réglé"] as const

export type IssueStatus = (typeof issueStatuses)[number]

/** Période où le camion ne peut pas rouler : CT, révision, panne… */
export type Downtime = { from: string; to: string; reason: string }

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
