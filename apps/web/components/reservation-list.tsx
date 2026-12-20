"use client"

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
import { Label } from "@workspace/ui/components/label"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { FormField, Select, Textarea } from "@/components/form-fields"
import { useReservations } from "@/components/reservations-provider"
import { TeamLabel } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatDate, formatPeriod } from "@/lib/format"
import {
  findConflict,
  findOverloads,
  getBookings,
  type Booking,
  type Reservation,
} from "@/lib/reservations"
import { truckModels, type Truck } from "@/lib/trucks"

function ReservationSummary({
  reservation,
  truck,
  children,
}: {
  reservation: Reservation
  truck?: Truck
  children?: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 gap-5">
      <div className="hidden w-32 shrink-0 self-start rounded-lg bg-stage px-2 pt-3 pb-2 sm:block">
        {truck ? (
          <Image
            src={truckModels[truck.model].image}
            alt=""
            width={1418}
            height={631}
            sizes="128px"
            className="h-auto w-full"
          />
        ) : (
          <p className="py-2 text-center text-[0.8125rem] leading-snug text-muted-foreground">
            Pas de camion choisi
          </p>
        )}
      </div>
      <div className="min-w-0">
        <h2 className="text-lg leading-snug font-bold tracking-tight">
          {reservation.action} à {reservation.place}
        </h2>
        <p className="mt-0.5 text-[0.9375rem] font-medium">
          {formatPeriod(reservation.from, reservation.to)}
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {reservation.requester}, {reservation.club}
          <br />
          Demandé le {formatDate(reservation.requestedOn)}
        </p>
        <p className="mt-1.5 text-sm">
          <TeamLabel team={reservation.team} />
        </p>
        {children}
      </div>
    </div>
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

function ConflictNote({ conflict }: { conflict: Booking }) {
  return (
    <>
      {conflict.kind === "immobilisé" ? "Immobilisé" : "Déjà pris"} :{" "}
      {conflict.place}, {formatPeriod(conflict.from, conflict.to)}.
    </>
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
      className="mb-4 rounded-lg bg-status-alert-soft px-4 py-3 text-[0.9375rem] font-medium text-status-alert"
    >
      Il manque {missing} camion{missing > 1 && "s"} ({formatPeriod(from, to)})
      : plus de demandes que de camions libres.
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
  const id = React.useId()
  const { trucks, trailers } = useTrucks()
  const { reservations, accept, refuse } = useReservations()
  const [truckId, setTruckId] = React.useState(reservation.truckId ?? "")
  const [trailerId, setTrailerId] = React.useState(reservation.trailerId ?? "")

  const bookings = getBookings(trucks, reservations)
  const conflictFor = (resource: "truckId" | "trailerId", candidate: string) =>
    findConflict(
      bookings,
      resource,
      candidate,
      reservation.from,
      reservation.to
    )

  const truck = trucks.find((candidate) => candidate.id === truckId)
  const conflict = truck && conflictFor("truckId", truck.id)
  const trailerConflict = trailerId && conflictFor("trailerId", trailerId)
  const who = `${reservation.requester}, ${reservation.action.toLowerCase()} à ${reservation.place}`

  return (
    <li className="grid gap-5 rounded-xl border p-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8">
      <ReservationSummary reservation={reservation} truck={truck} />
      <div>
        <Label htmlFor={id}>Camion attribué</Label>
        <Select
          id={id}
          value={truckId}
          onChange={(event) => setTruckId(event.target.value)}
          aria-describedby={`${id}-note`}
          className="mt-2"
        >
          <option value="" disabled>
            Choisir un camion
          </option>
          {trucks.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name}, {truckModels[candidate.model].label}
              {conflictFor("truckId", candidate.id) ? " (indisponible)" : ""}
            </option>
          ))}
        </Select>
        <p
          id={`${id}-note`}
          className="mt-2 text-[0.8125rem] text-status-alert empty:hidden"
        >
          {conflict && <ConflictNote conflict={conflict} />}
        </p>
        <Label htmlFor={`${id}-trailer`} className="mt-4">
          Remorque
        </Label>
        <Select
          id={`${id}-trailer`}
          value={trailerId}
          onChange={(event) => setTrailerId(event.target.value)}
          aria-describedby={`${id}-trailer-note`}
          className="mt-2"
        >
          <option value="">Sans remorque</option>
          {trailers.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name}, {candidate.site}
              {conflictFor("trailerId", candidate.id) ? " (indisponible)" : ""}
            </option>
          ))}
        </Select>
        <p
          id={`${id}-trailer-note`}
          className="mt-2 text-[0.8125rem] text-status-alert empty:hidden"
        >
          {trailerConflict && <ConflictNote conflict={trailerConflict} />}
        </p>
        <div className="mt-4 flex gap-2">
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
            Accepter
          </Button>
        </div>
      </div>
    </li>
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
    <li className="flex flex-wrap items-start justify-between gap-5 rounded-xl border p-5">
      <ReservationSummary reservation={reservation} truck={truck}>
        {reservation.refusalReason ? (
          <p className="mt-2 text-[0.9375rem]">
            <span className="font-semibold">Motif :</span>{" "}
            {reservation.refusalReason}
          </p>
        ) : (
          truck && (
            <p className="mt-2 text-[0.9375rem] font-semibold">
              {truck.name}
              {trailer && `, ${trailer.name.toLowerCase()}`}
            </p>
          )
        )}
      </ReservationSummary>
      <Button
        variant="outline"
        className="h-10 px-4"
        onClick={() => {
          reopen(reservation.id)
          onDone("Demande remise en attente.")
        }}
      >
        Remettre en attente
      </Button>
    </li>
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
        className="rounded-lg bg-status-available-soft px-4 py-3 text-[0.9375rem] font-medium text-status-available empty:hidden"
      >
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
              <p className="py-10 text-muted-foreground">{empty}</p>
            ) : (
              <ul className="grid gap-4">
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
