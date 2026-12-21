"use client"

import * as React from "react"

import { useData } from "@/hooks/use-database"
import { toHistory } from "@/hooks/use-history"
import { commit, type Operation } from "@/lib/database"
import { reservationEvent } from "@/lib/history"
import { createId } from "@/lib/id"
import type { Reservation } from "@/lib/reservations"

type ReservationsContextValue = {
  reservations: Reservation[]
  accept: (id: string, truckIds: string[], trailerIds: string[]) => void
  refuse: (id: string, reason: string) => void
  reopen: (id: string) => void
  cancel: (id: string) => void
  /** Renvoie l'identifiant de la nouvelle réservation. */
  add: (reservation: Omit<Reservation, "id">) => string
}

const ReservationsContext =
  React.createContext<ReservationsContextValue | null>(null)

export function ReservationsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const { reservations } = useData()

  const value = React.useMemo(() => {
    const change = (
      id: string,
      values: Partial<Reservation>,
      op: Operation,
      sent: Record<string, unknown>,
      title: string,
      reason?: string
    ) => {
      const before = reservations.find((reservation) => reservation.id === id)
      if (!before) return
      commit(
        (data) => ({
          reservations: data.reservations.map((reservation) =>
            reservation.id === id ? { ...reservation, ...values } : reservation
          ),
        }),
        op,
        { id, ...sent },
        toHistory(reservationEvent(title, { ...before, ...values }, reason))
      )
    }

    return {
      reservations,
      accept: (id: string, truckIds: string[], trailerIds: string[]) =>
        change(
          id,
          { status: "acceptée", truckIds, trailerIds, refusalReason: null },
          "reservation_accept",
          { truckIds, trailerIds },
          "Demande acceptée"
        ),
      refuse: (id: string, refusalReason: string) =>
        change(
          id,
          { status: "refusée", refusalReason },
          "reservation_refuse",
          { reason: refusalReason },
          "Demande refusée",
          `motif : ${refusalReason}`
        ),
      reopen: (id: string) =>
        change(
          id,
          { status: "en attente", refusalReason: null },
          "reservation_reopen",
          {},
          "Réservation remise en attente"
        ),
      cancel: (id: string) => {
        const before = reservations.find((reservation) => reservation.id === id)
        if (!before) return
        commit(
          (data) => ({
            reservations: data.reservations.filter((other) => other.id !== id),
          }),
          "reservation_cancel",
          { id },
          toHistory(
            reservationEvent(
              before.status === "acceptée"
                ? "Réservation annulée"
                : "Demande annulée",
              before
            )
          )
        )
      },
      add: (values: Omit<Reservation, "id">) => {
        const reservation = { ...values, id: createId() }
        commit(
          (data) => ({ reservations: [...data.reservations, reservation] }),
          "reservation_add",
          reservation,
          toHistory(
            reservationEvent(
              values.author ? "Réservation directe" : "Demande envoyée",
              values
            )
          )
        )
        return reservation.id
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
