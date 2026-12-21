"use client"

import * as React from "react"

import { logHistory } from "@/hooks/use-access"
import { createListStore } from "@/hooks/use-stored-list"
import { exampleReservations } from "@/lib/example-data"
import { reservationEvent } from "@/lib/history"
import { createId } from "@/lib/id"
import type { Reservation } from "@/lib/reservations"

type ReservationsContextValue = {
  reservations: Reservation[]
  accept: (id: string, truckIds: string[], trailerIds: string[]) => void
  refuse: (id: string, reason: string) => void
  reopen: (id: string) => void
  /** Renvoie l'identifiant de la nouvelle réservation. */
  add: (reservation: Omit<Reservation, "id">) => string
}

const ReservationsContext =
  React.createContext<ReservationsContextValue | null>(null)

const store = createListStore("ffck-camions-reservations", exampleReservations)

export function ReservationsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const reservations = store.useList()

  const value = React.useMemo(() => {
    const change = (
      id: string,
      values: Partial<Reservation>,
      title: string,
      reason?: string
    ) => {
      const before = reservations.find((reservation) => reservation.id === id)
      if (before)
        logHistory(reservationEvent(title, { ...before, ...values }, reason))
      store.change((current) =>
        current.map((reservation) =>
          reservation.id === id ? { ...reservation, ...values } : reservation
        )
      )
    }

    return {
      reservations,
      accept: (id: string, truckIds: string[], trailerIds: string[]) =>
        change(
          id,
          {
            status: "acceptée",
            truckIds,
            trailerIds,
            refusalReason: null,
          },
          "Demande acceptée"
        ),
      refuse: (id: string, refusalReason: string) =>
        change(
          id,
          { status: "refusée", refusalReason },
          "Demande refusée",
          `motif : ${refusalReason}`
        ),
      reopen: (id: string) =>
        change(
          id,
          { status: "en attente", refusalReason: null },
          "Réservation remise en attente"
        ),
      add: (reservation: Omit<Reservation, "id">) => {
        const id = createId()
        store.change((current) => [...current, { ...reservation, id }])
        logHistory(
          reservationEvent(
            reservation.author ? "Réservation directe" : "Demande envoyée",
            reservation
          )
        )
        return id
      },
    }
  }, [reservations])

  return <ReservationsContext value={value}>{children}</ReservationsContext>
}

export function useReservations() {
  const context = React.use(ReservationsContext)
  if (!context) {
    throw new Error(
      "useReservations doit être utilisé dans un ReservationsProvider."
    )
  }
  return context
}
