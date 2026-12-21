"use client"

import * as React from "react"

import { logHistory } from "@/hooks/use-access"
import { createListStore } from "@/hooks/use-stored-list"
import { getToday } from "@/hooks/use-today"
import { exampleTrailers, exampleTrucks } from "@/lib/example-data"
import { truckEvents } from "@/lib/history"
import { createId } from "@/lib/id"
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

// Un nouveau scan recharge la page : les camions sont gardés sur l'appareil pour retrouver le trajet en cours.
const store = createListStore("ffck-camions-flotte", exampleTrucks)

/** Photos et documents ne survivent pas au rechargement de la page : on retire leurs adresses périmées. */
function dropLostFiles(trucks: Truck[]) {
  return trucks.map((truck) => ({
    ...truck,
    issues: truck.issues.map((issue) =>
      isLost(issue.photo) ? { ...issue, photo: null } : issue
    ),
    documents: truck.documents.map((document) =>
      isLost(document.file) ? { ...document, file: null } : document
    ),
  }))
}

const isLost = (file: string | null) => Boolean(file?.startsWith("blob:"))

if (
  typeof window !== "undefined" &&
  store
    .read()
    .some(
      ({ issues, documents }) =>
        issues.some(({ photo }) => isLost(photo)) ||
        documents.some(({ file }) => isLost(file))
    )
) {
  store.change(dropLostFiles)
}

export function TrucksProvider({ children }: { children: React.ReactNode }) {
  const trucks = store.useList()
  const [trailers, setTrailers] = React.useState(exampleTrailers)

  const value = React.useMemo(
    () => ({
      trucks,
      trailers,
      addTruck: (values: TruckValues) => {
        const truck = createTruck(createId(), values)
        store.change((current) => [...current, truck])
        logHistory({
          kind: "flotte",
          title: "Camion ajouté",
          detail: `${truck.name}, ${truck.plate}`,
          truckIds: [truck.id],
        })
        return truck
      },
      updateTruck: (id: string, values: Partial<Truck>) => {
        const before = trucks.find((truck) => truck.id === id)
        if (before) logHistory(...truckEvents(before, values, getToday()))
        store.change((current) =>
          current.map((truck) =>
            truck.id === id ? { ...truck, ...values } : truck
          )
        )
      },
      addTrailer: (values: Omit<Trailer, "id">) => {
        setTrailers((current) => [...current, { ...values, id: createId() }])
        logHistory({
          kind: "flotte",
          title: "Remorque ajoutée",
          detail: `${values.name}, ${values.site}`,
        })
      },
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
