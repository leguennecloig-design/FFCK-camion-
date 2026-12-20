import type { Site } from "@/lib/trucks"

export type Trailer = {
  id: string
  name: string
  plate: string | null
  site: Site
  /** Nombre de bateaux. */
  capacity: number | null
  referent: string | null
}
