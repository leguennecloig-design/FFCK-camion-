"use client"

import * as React from "react"

import { exampleTrailers, exampleTrucks } from "@/lib/example-data"
import { createId } from "@/lib/id"
import { createStore } from "@/lib/local-store"
import type { Trailer } from "@/lib/trailers"
import { createTruck, type Truck, type TruckValues } from "@/lib/trucks"

type TrucksContextValue = {
  trucks: Truck[]
  trailers: Trailer[]
  addTruck: (values: TruckValues) => Truck
  updateTruck: (id: string, values: Partial<Truck>) => void
  addTrailer: (values: Omit<Trailer, "id">) => void
}

const TrucksContext = React.createContext<TrucksContextValue | null>(null)

// Maquette : en attendant la base de données, les camions sont gardés sur l'appareil,
// pour qu'un nouveau scan, qui recharge la page, retrouve le trajet en cours.
const store = createStore("ffck-camions-flotte")

function parseTrucks(raw: string | null): Truck[] {
  if (!raw) return exampleTrucks
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? (value as Truck[]) : exampleTrucks
  } catch {
    return exampleTrucks
  }
}

function changeTrucks(change: (trucks: Truck[]) => Truck[]) {
  store.write(JSON.stringify(change(parseTrucks(store.read()))))
}

/** Les photos ne survivent pas au rechargement de la page : on retire leurs adresses périmées. */
function dropLostPhotos(trucks: Truck[]) {
  return trucks.map((truck) => ({
    ...truck,
    issues: truck.issues.map((issue) =>
      issue.photo?.startsWith("blob:") ? { ...issue, photo: null } : issue
    ),
  }))
}

if (typeof window !== "undefined" && store.read()?.includes('"blob:')) {
  changeTrucks(dropLostPhotos)
}

export function TrucksProvider({ children }: { children: React.ReactNode }) {
  const raw = React.useSyncExternalStore(
    store.subscribe,
    store.read,
    () => null
  )
  const trucks = React.useMemo(() => parseTrucks(raw), [raw])
  const [trailers, setTrailers] = React.useState(exampleTrailers)

  const value = React.useMemo(
    () => ({
      trucks,
      trailers,
      addTruck: (values: TruckValues) => {
        const truck = createTruck(createId(), values)
        changeTrucks((current) => [...current, truck])
        return truck
      },
      updateTruck: (id: string, values: Partial<Truck>) =>
        changeTrucks((current) =>
          current.map((truck) =>
            truck.id === id ? { ...truck, ...values } : truck
          )
        ),
      addTrailer: (values: Omit<Trailer, "id">) =>
        setTrailers((current) => [...current, { ...values, id: createId() }]),
    }),
    [trucks, trailers]
  )

  return <TrucksContext value={value}>{children}</TrucksContext>
}

export function useTrucks() {
  const context = React.use(TrucksContext)
  if (!context) {
    throw new Error("useTrucks doit être utilisé dans un TrucksProvider.")
  }
  return context
}
