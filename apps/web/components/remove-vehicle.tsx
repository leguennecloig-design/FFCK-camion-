"use client"

import { Archive } from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@workspace/ui/components/button"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { useReservations } from "@/components/reservations-provider"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { getBookings } from "@/lib/reservations"
import type { Trailer } from "@/lib/trailers"
import { findCurrentTrip, type Truck } from "@/lib/trucks"

/** Retire un véhicule vendu ou hors service ; on peut le remettre depuis la liste. */
export function RemoveVehicle(
  props:
    { kind: "camion"; vehicle: Truck } | { kind: "remorque"; vehicle: Trailer }
) {
  const router = useRouter()
  const today = useToday()
  const { trucks, archiveTruck, archiveTrailer } = useTrucks()
  const { reservations } = useReservations()
  const { name, id } = props.vehicle

  const booked = getBookings(trucks, reservations, today).some(
    (booking) =>
      today &&
      booking.to >= today &&
      (booking.kind === "à venir" || booking.kind === "en cours") &&
      (props.kind === "camion" ? booking.truckId : booking.trailerId) === id
  )
  let blocked: string | null = null
  if (props.kind === "camion" && findCurrentTrip(props.vehicle))
    blocked = `${name} n’est pas encore rendu.`
  else if (booked)
    blocked = `${name} a une réservation à venir. Annule-la d’abord.`

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" className="h-10 px-3.5">
          <Archive aria-hidden />
          Retirer
        </Button>
      }
      title={`Retirer ${name} ?`}
      description={
        props.kind === "camion"
          ? "Il ne pourra plus être réservé ni pris. Son carnet de bord et ses statistiques sont gardés."
          : "Elle ne pourra plus être réservée. Tu pourras la remettre."
      }
      blocked={blocked}
      confirmLabel="Retirer"
      onConfirm={() => {
        if (props.kind === "camion") {
          archiveTruck(props.vehicle, true)
          router.push("/camions")
        } else archiveTrailer(props.vehicle, true)
      }}
    />
  )
}
