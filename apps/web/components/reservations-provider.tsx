"use client"

import * as React from "react"

import { exampleReservations } from "@/lib/example-data"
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

// Maquette : les réservations vivent en mémoire jusqu'au branchement de la base de données.
export function ReservationsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [reservations, setReservations] = React.useState(exampleReservations)

  const value = React.useMemo(() => {
    const change = (id: string, values: Partial<Reservation>) =>
      setReservations((current) =>
        current.map((reservation) =>
          reservation.id === id ? { ...reservation, ...values } : reservation
        )
      )

    return {
      reservations,
      accept: (id: string, truckIds: string[], trailerIds: string[]) =>
        change(id, {
          status: "acceptée",
          truckIds,
          trailerIds,
          refusalReason: null,
        }),
      refuse: (id: string, refusalReason: string) =>
        change(id, { status: "refusée", refusalReason }),
      reopen: (id: string) =>
        change(id, { status: "en attente", refusalReason: null }),
      add: (reservation: Omit<Reservation, "id">) => {
        const id = `m${Date.now()}`
        setReservations((current) => [...current, { ...reservation, id }])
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
