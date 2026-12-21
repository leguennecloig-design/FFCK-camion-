"use client"

import { Button } from "@workspace/ui/components/button"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { useReservations } from "@/components/reservations-provider"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatPeriod } from "@/lib/format"
import { findReservationTrip, type Reservation } from "@/lib/reservations"

/** Annuler sa demande ou sa réservation, tant que le camion n'est pas parti. */
export function CancelReservation({
  reservation,
  className,
  onDone,
}: {
  reservation: Reservation
  className?: string
  onDone?: () => void
}) {
  const today = useToday()
  const { trucks } = useTrucks()
  const { cancel } = useReservations()
  const { status, action, place, from, to } = reservation
  if (
    !today ||
    to < today ||
    status === "refusée" ||
    trucks.some((truck) => findReservationTrip(truck, reservation))
  )
    return null

  const what = status === "acceptée" ? "la réservation" : "la demande"
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" className={className ?? "h-10 w-fit px-4"}>
          Annuler {what}
        </Button>
      }
      title={`Annuler ${what} ?`}
      description={`${action} à ${place}, ${formatPeriod(from, to)}.`}
      confirmLabel={`Annuler ${what}`}
      onConfirm={() => {
        cancel(reservation.id)
        onDone?.()
      }}
    />
  )
}
