"use client"

import { Check, CircleAlert, Inbox } from "lucide-react"
import Image from "next/image"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"
import { cn } from "@workspace/ui/lib/utils"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { DateTile } from "@/components/date-tile"
import { DisclosureRow } from "@/components/disclosure"
import { FormField, Textarea } from "@/components/form-fields"
import { useReservations } from "@/components/reservations-provider"
import { TeamLabel } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import {
  trailerOptions,
  truckOptions,
  VehiclePicker,
} from "@/components/vehicle-picker"
import { useToday } from "@/hooks/use-today"
import { daysBetween, formatDate, formatPeriod } from "@/lib/format"
import {
  findConflict,
  findOverloads,
  getBookings,
  type Reservation,
} from "@/lib/reservations"
import { trailerImage, type Trailer } from "@/lib/trailers"
import { truckModels, type Truck } from "@/lib/trucks"

function duration(from: string, to: string) {
  const days = daysBetween(from, to) + 1
  return `${days} jour${days > 1 ? "s" : ""}`
}

/** Petite image du camion attribué, ou une place vide à pointillés. */
function VehicleThumb({
  truck,
  trailer,
}: {
  truck?: Truck
  trailer?: Trailer
}) {
  return (
    <span className="hidden w-60 shrink-0 items-center gap-2.5 sm:flex">
      <span
        className={cn(
          "flex h-10 w-16 shrink-0 items-end justify-center rounded-md px-1 pb-1",
          truck ? "bg-stage" : "border border-dashed border-foreground/25"
        )}
      >
        {truck && (
          <Image
            src={truckModels[truck.model].image}
            alt=""
            width={1418}
            height={631}
            sizes="64px"
            className="h-auto w-full transition-transform duration-500 motion-safe:group-hover/sum:translate-x-1"
          />
        )}
      </span>
      {trailer && (
        <span className="-ml-2 flex h-10 w-12 shrink-0 items-end justify-center rounded-md bg-stage px-1 pb-1">
          <Image
            src={trailerImage.src}
            alt=""
            width={trailerImage.width}
            height={trailerImage.height}
            sizes="48px"
            className="h-auto w-full transition-transform duration-500 motion-safe:group-hover/sum:translate-x-1"
          />
        </span>
      )}
      <span className="min-w-0 text-sm leading-tight">
        <span
          className={cn(
            "block truncate font-semibold",
            !truck && "text-muted-foreground"
          )}
        >
          {truck?.name ?? "À attribuer"}
        </span>
        {trailer && (
          <span className="block truncate text-muted-foreground">
            + {trailer.name}
          </span>
        )}
      </span>
    </span>
  )
}

function ReservationRow({
  reservation,
  muted = false,
  truck,
  trailer,
  children,
}: {
  reservation: Reservation
  muted?: boolean
  truck?: Truck
  trailer?: Trailer
  children: React.ReactNode
}) {
  return (
    <DisclosureRow
      group="reservations"
      leading={
        <DateTile
          date={reservation.from}
          team={reservation.team}
          muted={muted}
        />
      }
      title={`${reservation.action} à ${reservation.place}`}
      detail={
        <>
          {formatPeriod(reservation.from, reservation.to)}
          <span className="text-foreground/70">
            {" "}
            ({duration(reservation.from, reservation.to)})
          </span>
          , {reservation.requester}
        </>
      }
      aside={<VehicleThumb truck={truck} trailer={trailer} />}
    >
      <div className="grid gap-5 sm:pl-[4.5rem]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <TeamLabel team={reservation.team} />
          <span className="text-muted-foreground">
            {reservation.manual
              ? `Ajoutée par toi le ${formatDate(reservation.requestedOn)}`
              : `${reservation.club}, demandé le ${formatDate(reservation.requestedOn)}`}
          </span>
        </div>
        {reservation.refusalReason && (
          <p className="rounded-lg bg-muted px-4 py-3 text-sm">
            <span className="font-semibold">Motif du refus :</span>{" "}
            {reservation.refusalReason}
          </p>
        )}
        {children}
      </div>
    </DisclosureRow>
  )
}

function RefuseDialog({
  reservation,
  onRefuse,
}: {
  reservation: Reservation
  onRefuse: (reason: string) => void
}) {
  const [error, setError] = React.useState(false)

  return (
    <Dialog onOpenChange={() => setError(false)}>
      <DialogTrigger
        render={<Button variant="outline" className="h-10 flex-1 px-4" />}
      >
        Refuser
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Refuser la demande
          </DialogTitle>
          <DialogDescription>
            {reservation.requester}, {reservation.action.toLowerCase()} à{" "}
            {reservation.place}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const reason = String(data.get("reason") ?? "").trim()
            if (reason) onRefuse(reason)
            else {
              setError(true)
              event.currentTarget.querySelector("textarea")?.focus()
            }
          }}
        >
          <FormField
            name="reason"
            label="Motif du refus"
            error={
              error ? "Indique un motif, le demandeur le verra." : undefined
            }
          >
            {(control) => (
              <Textarea {...control} onChange={() => setError(false)} />
            )}
          </FormField>
          <DialogFooter className="-mx-6 -mb-6 px-6">
            <DialogClose
              render={<Button variant="outline" className="h-10 px-4" />}
            >
              Annuler
            </DialogClose>
            <Button type="submit" className="h-10 px-4">
              Refuser la demande
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Prévient quand il y a plus de demandes que de camions libres. */
function OverloadNotice() {
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const today = useToday()
  if (!today) return null

  const overloads = findOverloads(
    trucks,
    getBookings(trucks, reservations),
    today
  )
  return overloads.map(({ from, to, missing }) => (
    <p
      key={from}
      className="mb-4 flex items-center gap-3 rounded-lg bg-status-alert-soft px-4 py-3 text-[0.9375rem] font-medium text-status-alert"
    >
      <CircleAlert aria-hidden className="size-5 shrink-0" />
      <span>
        Il manque {missing} camion{missing > 1 && "s"} ({formatPeriod(from, to)}
        ) : plus de demandes que de camions libres.
      </span>
    </p>
  ))
}

function PendingReservation({
  reservation,
  onDone,
}: {
  reservation: Reservation
  onDone: (message: string) => void
}) {
  const { trucks, trailers } = useTrucks()
  const { reservations, accept, refuse } = useReservations()
  const bookings = getBookings(trucks, reservations)
  const conflictFor =
    (resource: "truckId" | "trailerId") => (candidate: string) =>
      findConflict(
        bookings,
        resource,
        candidate,
        reservation.from,
        reservation.to
      )

  // Le véhicule demandé n'est proposé que s'il est encore libre.
  const freeOrEmpty = (resource: "truckId" | "trailerId") => {
    const id = reservation[resource]
    return id && !conflictFor(resource)(id) ? id : ""
  }
  const [truckId, setTruckId] = React.useState(() => freeOrEmpty("truckId"))
  const [trailerId, setTrailerId] = React.useState(() =>
    freeOrEmpty("trailerId")
  )

  const truck = trucks.find((candidate) => candidate.id === truckId)
  const trailer = trailers.find((candidate) => candidate.id === trailerId)
  const conflict = truck && conflictFor("truckId")(truck.id)
  const trailerConflict = trailerId && conflictFor("trailerId")(trailerId)
  const who = `${reservation.requester}, ${reservation.action.toLowerCase()} à ${reservation.place}`
  const wanted = trucks.find(
    (candidate) => candidate.id === reservation.truckId
  )

  return (
    <ReservationRow reservation={reservation} truck={truck} trailer={trailer}>
      <div className="grid gap-3">
        <p className="text-sm font-medium">
          Camion
          {wanted && (
            <span className="font-normal text-muted-foreground">
              {" "}
              (le demandeur voulait {wanted.name}
              {wanted.id !== truckId && ", pas libre sur ces dates"})
            </span>
          )}
        </p>
        <VehiclePicker
          label="Camion attribué"
          name={`truck-${reservation.id}`}
          options={truckOptions(trucks, conflictFor("truckId"))}
          value={conflict ? "" : truckId}
          onChange={setTruckId}
          className="lg:grid-cols-6"
        />
        <p className="mt-2 text-sm font-medium">Remorque</p>
        <VehiclePicker
          label="Remorque"
          name={`trailer-${reservation.id}`}
          noneLabel="Sans remorque"
          options={trailerOptions(trailers, conflictFor("trailerId"))}
          value={trailerConflict ? "" : trailerId}
          onChange={setTrailerId}
          className="sm:grid-cols-4"
        />
        <div className="mt-3 flex gap-2 sm:max-w-sm">
          <RefuseDialog
            reservation={reservation}
            onRefuse={(reason) => {
              refuse(reservation.id, reason)
              onDone(`Demande refusée : ${who}.`)
            }}
          />
          <Button
            className="h-10 flex-1 px-4"
            disabled={!truck || Boolean(conflict || trailerConflict)}
            onClick={() => {
              accept(reservation.id, truckId, trailerId || null)
              onDone(`Demande acceptée : ${who}.`)
            }}
          >
            <Check aria-hidden />
            Accepter
          </Button>
        </div>
        {!truck && (
          <p className="text-sm text-muted-foreground">
            Choisis un camion libre pour pouvoir accepter.
          </p>
        )}
      </div>
    </ReservationRow>
  )
}

function HandledReservation({
  reservation,
  onDone,
}: {
  reservation: Reservation
  onDone: (message: string) => void
}) {
  const { trucks, trailers } = useTrucks()
  const { reopen } = useReservations()
  const truck = trucks.find((candidate) => candidate.id === reservation.truckId)
  const trailer = trailers.find(
    (candidate) => candidate.id === reservation.trailerId
  )

  return (
    <ReservationRow
      reservation={reservation}
      muted={reservation.status === "refusée"}
      truck={truck}
      trailer={trailer}
    >
      <Button
        variant="outline"
        className="h-10 w-fit px-4"
        onClick={() => {
          reopen(reservation.id)
          onDone("Demande remise en attente.")
        }}
      >
        Remettre en attente
      </Button>
    </ReservationRow>
  )
}

const sections = [
  {
    status: "en attente",
    label: "En attente",
    empty: "Aucune demande à traiter.",
  },
  {
    status: "acceptée",
    label: "Acceptées",
    empty: "Aucune réservation à venir.",
  },
  { status: "refusée", label: "Refusées", empty: "Aucune demande refusée." },
] as const

export function ReservationList() {
  const { reservations } = useReservations()
  const [message, setMessage] = React.useState("")

  return (
    <Tabs
      defaultValue="en attente"
      className="mt-6 gap-4"
      onValueChange={() => setMessage("")}
    >
      <AppTabsList>
        {sections.map(({ status, label }) => (
          <AppTabsTrigger key={status} value={status}>
            {label} (
            {reservations.filter((item) => item.status === status).length})
          </AppTabsTrigger>
        ))}
      </AppTabsList>
      <p
        role="status"
        key={message}
        className="flex items-center gap-3 rounded-lg bg-status-available-soft px-4 py-3 text-[0.9375rem] font-medium text-status-available empty:hidden motion-safe:animate-fade-up"
      >
        {message && <Check aria-hidden className="size-5 shrink-0" />}
        {message}
      </p>
      {sections.map(({ status, empty }) => {
        const items = reservations
          .filter((item) => item.status === status)
          .sort((a, b) => a.from.localeCompare(b.from))
        const Item =
          status === "en attente" ? PendingReservation : HandledReservation

        return (
          <TabsContent key={status} value={status}>
            {status === "en attente" && <OverloadNotice />}
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-14 text-center text-muted-foreground">
                <span className="flex size-12 items-center justify-center rounded-full bg-stage">
                  <Inbox aria-hidden className="size-6 text-primary" />
                </span>
                {empty}
              </div>
            ) : (
              <ul>
                {items.map((item) => (
                  <Item key={item.id} reservation={item} onDone={setMessage} />
                ))}
              </ul>
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
