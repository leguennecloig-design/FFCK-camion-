"use client"

import * as React from "react"

import { useData } from "@/hooks/use-database"
import { toHistory } from "@/hooks/use-history"
import { getToday } from "@/hooks/use-today"
import { commit, type Upload } from "@/lib/database"
import { prepareUpload } from "@/lib/files"
import { truckEvents } from "@/lib/history"
import { createId } from "@/lib/id"
import type { Trailer } from "@/lib/trailers"
import {
  createTruck,
  type Issue,
  type Trip,
  type Truck,
  type TruckDocument,
  type TruckValues,
} from "@/lib/trucks"

type TrucksContextValue = {
  /** La flotte en service. */
  trucks: Truck[]
  trailers: Trailer[]
  /** Avec les camions retirés, pour les statistiques et l'historique. */
  allTrucks: Truck[]
  removedTrailers: Trailer[]
  addTruck: (values: TruckValues) => Truck
  updateTruck: (id: string, values: Partial<Truck>) => void
  /** Départ et retour après un scan : ouverts à tout le monde. */
  startTrip: (truck: Truck, trip: Trip) => void
  endTrip: (truck: Truck, values: Partial<Truck>, trip: Trip) => void
  reportIssue: (truck: Truck, issue: Issue, photo: File | null) => void
  saveDocument: (truck: Truck, document: TruckDocument, file: File) => void
  addTrailer: (values: Omit<Trailer, "id">) => void
  updateTrailer: (trailer: Trailer) => void
  /** Retire de la flotte ou remet en service, sans rien effacer. */
  archiveTruck: (truck: Truck, archived: boolean) => void
  archiveTrailer: (trailer: Trailer, archived: boolean) => void
}

const TrucksContext = React.createContext<TrucksContextValue | null>(null)

/** Les champs simples que l'admin peut modifier ; les listes sont envoyées à part. */
const editable = [
  "name",
  "model",
  "site",
  "seats",
  "referent",
  "tollBadge",
  "plate",
  "mileage",
  "status",
  "inspectionDue",
  "pollutionDue",
  "insuranceDue",
  "nextServiceKm",
  "nextServiceDate",
] as const satisfies (keyof Truck)[]

function withIds<T extends { id?: string }>(items: T[] | undefined) {
  return items?.map((item) => (item.id ? item : { ...item, id: createId() }))
}

/** Ce qui a vraiment changé, pour ne pas écraser le travail de quelqu'un d'autre. */
function changesOf(before: Truck, values: Partial<Truck>) {
  return {
    fields: Object.fromEntries(
      editable
        .filter((field) => field in values && values[field] !== before[field])
        .map((field) => [field, values[field]])
    ),
    issues: values.issues
      ?.filter(({ id, status }) =>
        before.issues.some((old) => old.id === id && old.status !== status)
      )
      .map(({ id, status }) => ({ id, status })),
    downtimes: values.downtimes?.filter(
      ({ id }) => !before.downtimes.some((old) => old.id === id)
    ),
    removedDowntimes:
      values.downtimes &&
      before.downtimes
        .filter(({ id }) => !values.downtimes!.some((kept) => kept.id === id))
        .map(({ id }) => id),
    services: values.services?.filter(
      ({ id }) => !before.services.some((old) => old.id === id)
    ),
  }
}

export function TrucksProvider({ children }: { children: React.ReactNode }) {
  const { trucks: allTrucks, trailers: allTrailers } = useData()

  const value = React.useMemo<TrucksContextValue>(() => {
    const trucks = allTrucks.filter((truck) => !truck.archived)
    const trailers = allTrailers.filter((trailer) => !trailer.archived)
    const flag = (archived: boolean) => ({
      archived: archived ? (true as const) : undefined,
    })
    /** Affiche les nouvelles valeurs et envoie l'opération. */
    const save = (
      truck: Truck,
      values: Partial<Truck>,
      op: Parameters<typeof commit>[1],
      sent: Record<string, unknown>,
      upload?: Upload
    ) =>
      commit(
        (data) => ({
          trucks: data.trucks.map((other) =>
            other.id === truck.id ? { ...other, ...values } : other
          ),
        }),
        op,
        sent,
        toHistory(...truckEvents(truck, values, getToday())),
        { upload }
      )

    return {
      trucks,
      trailers,
      allTrucks,
      removedTrailers: allTrailers.filter((trailer) => trailer.archived),
      addTruck: (values) => {
        const truck = createTruck(createId(), values)
        commit(
          (data) => ({ trucks: [...data.trucks, truck] }),
          "truck_add",
          { id: truck.id, fields: values },
          toHistory({
            kind: "flotte",
            title: "Camion ajouté",
            detail: `${truck.name}, ${truck.plate}`,
            truckIds: [truck.id],
          })
        )
        return truck
      },
      updateTruck: (id, changed) => {
        const before = trucks.find((truck) => truck.id === id)
        if (!before) return
        const values = {
          ...changed,
          ...(changed.downtimes && { downtimes: withIds(changed.downtimes) }),
          ...(changed.services && { services: withIds(changed.services) }),
        }
        save(before, values, "truck_update", {
          id,
          ...changesOf(before, values),
        })
      },
      startTrip: (truck, trip) =>
        save(
          truck,
          {
            status: "pris",
            mileage: trip.startKm,
            trips: [trip, ...truck.trips],
          },
          "trip_start",
          { ...trip, truckId: truck.id }
        ),
      endTrip: (truck, values, trip) =>
        save(
          truck,
          {
            ...values,
            trips: truck.trips.map((other) =>
              other.id === trip.id ? trip : other
            ),
          },
          "trip_end",
          { ...trip, coordinates: values.positionCoordinates ?? null }
        ),
      reportIssue: (truck, values, photo) => {
        const issue = { ...values, id: createId() }
        const upload = photo ? prepareUpload(photo, true) : undefined
        save(
          truck,
          {
            issues: [
              { ...issue, photo: photo && URL.createObjectURL(photo) },
              ...truck.issues,
            ],
          },
          "issue_add",
          { ...issue, truckId: truck.id, photo: upload?.path ?? null },
          upload
        )
      },
      saveDocument: (truck, document, file) => {
        const upload = prepareUpload(file)
        save(
          truck,
          {
            documents: truck.documents.map((other) =>
              other.type === document.type
                ? { ...document, file: URL.createObjectURL(file) }
                : other
            ),
          },
          "truck_update",
          { id: truck.id, documents: [{ ...document, file: upload.path }] },
          upload
        )
      },
      addTrailer: (values) => {
        const trailer = { ...values, id: createId() }
        commit(
          (data) => ({ trailers: [...data.trailers, trailer] }),
          "trailer_add",
          trailer,
          toHistory({
            kind: "flotte",
            title: "Remorque ajoutée",
            detail: `${values.name}, ${values.site}`,
          })
        )
      },
      updateTrailer: (trailer) =>
        commit(
          (data) => ({
            trailers: data.trailers.map((other) =>
              other.id === trailer.id ? trailer : other
            ),
          }),
          "trailer_update",
          trailer,
          toHistory({
            kind: "flotte",
            title: "Remorque modifiée",
            detail: `${trailer.name}, ${trailer.site}`,
          })
        ),
      archiveTruck: (truck, archived) =>
        commit(
          (data) => ({
            trucks: data.trucks.map((other) =>
              other.id === truck.id ? { ...other, ...flag(archived) } : other
            ),
            reservations: data.reservations.map((reservation) =>
              archived && reservation.status === "en attente"
                ? {
                    ...reservation,
                    truckIds: reservation.truckIds.filter(
                      (id) => id !== truck.id
                    ),
                  }
                : reservation
            ),
          }),
          "truck_archive",
          { id: truck.id, archived },
          toHistory({
            kind: "flotte",
            title: archived ? "Camion retiré" : "Camion remis dans la flotte",
            detail: `${truck.name}, ${truck.plate}`,
            truckIds: [truck.id],
          })
        ),
      archiveTrailer: (trailer, archived) =>
        commit(
          (data) => ({
            trailers: data.trailers.map((other) =>
              other.id === trailer.id ? { ...other, ...flag(archived) } : other
            ),
            reservations: data.reservations.map((reservation) =>
              archived && reservation.status === "en attente"
                ? {
                    ...reservation,
                    trailerIds: reservation.trailerIds.filter(
                      (id) => id !== trailer.id
                    ),
                  }
                : reservation
            ),
          }),
          "trailer_archive",
          { id: trailer.id, archived },
          toHistory({
            kind: "flotte",
            title: archived
              ? "Remorque retirée"
              : "Remorque remise dans la flotte",
            detail: `${trailer.name}, ${trailer.site}`,
          })
        ),
    }
  }, [allTrucks, allTrailers])

  return <TrucksContext value={value}>{children}</TrucksContext>
}

export function useTrucks() {
  const context = React.use(TrucksContext)
  if (!context) {
    throw new Error("useTrucks doit être utilisé dans un TrucksProvider.")
  }
  return context
}
