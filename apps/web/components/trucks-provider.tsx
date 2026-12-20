"use client"

import * as React from "react"

import { exampleTrailers, exampleTrucks } from "@/lib/example-data"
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

// Maquette : les camions vivent en mémoire jusqu'au branchement de la base de données.
export function TrucksProvider({ children }: { children: React.ReactNode }) {
  const [trucks, setTrucks] = React.useState(exampleTrucks)
  const [trailers, setTrailers] = React.useState(exampleTrailers)

  const value = React.useMemo(
    () => ({
      trucks,
      trailers,
      addTruck: (values: TruckValues) => {
        const truck = createTruck(crypto.randomUUID(), values)
        setTrucks((current) => [...current, truck])
        return truck
      },
      updateTruck: (id: string, values: Partial<Truck>) =>
        setTrucks((current) =>
          current.map((truck) =>
            truck.id === id ? { ...truck, ...values } : truck
          )
        ),
      addTrailer: (values: Omit<Trailer, "id">) =>
        setTrailers((current) => [
          ...current,
          { ...values, id: crypto.randomUUID() },
        ]),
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
