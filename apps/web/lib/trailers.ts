import type { Site } from "@/lib/trucks"

export type Trailer = {
  id: string
  name: string
  plate: string | null
  site: Site
  /** Nombre de bateaux. */
  capacity: number | null
  referent: string | null
  /** Retirée de la flotte, sans être effacée. */
  archived?: true
}

/** Remorque à bateaux vue de profil, détourée. */
export const trailerImage = {
  src: "/modeles/remorque.webp",
  width: 438,
  height: 244,
}
