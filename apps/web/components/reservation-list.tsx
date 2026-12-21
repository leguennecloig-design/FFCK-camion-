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
import { CancelReservation } from "@/components/cancel-reservation"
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
import { usePerson } from "@/hooks/use-access"
import { useToday } from "@/hooks/use-today"
import { canManage } from "@/lib/access"
import { daysBetween, formatDate, formatList, formatPeriod } from "@/lib/format"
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

/** Images des véhicules attribués, ou une place vide à pointillés. */
function VehicleThumb({
  trucks,
  trailers,
  count,
}: {
  trucks: Truck[]
  trailers: Trailer[]
  count: number
}) {
  const [truck, ...others] = trucks
  const [trailer] = trailers
  return (
    <span className="hidden w-60 shrink-0 items-center gap-2.5 sm:flex">
      <span
        className={cn(
          "relative flex h-10 w-16 shrink-0 items-end justify-center rounded-md px-1 pb-1",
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
        {others.length > 0 && (
          <span
            aria-hidden
            className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] font-bold text-primary-foreground tabular-nums"
          >
            {trucks.length}
          </span>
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
            "line-clamp-2 font-semibold",
            !truck && "text-muted-foreground"
          )}
        >
          {truck
            ? formatList(trucks.map(({ name }) => name))
            : count > 1
              ? `${count} camions à attribuer`
              : "À attribuer"}
        </span>
        {trailer && (
          <span className="block truncate text-muted-foreground">
            + {formatList(trailers.map(({ name }) => name))}
          </span>
        )}
      </span>
    </span>
  )
}

function ReservationRow({
  reservation,
  muted = false,
  trucks,
  trailers,
  children,
}: {
  reservation: Reservation
  muted?: boolean
  trucks: Truck[]
  trailers: Trailer[]
  children?: React.ReactNode
}) {
  const person = usePerson()
  const { author } = reservation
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
      aside={
        <VehicleThumb
          trucks={trucks}
          trailers={trailers}
          count={reservation.truckCount}
        />
      }
    >
      <div className="grid gap-5 sm:pl-[4.5rem]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <TeamLabel team={reservation.team} />
          <span className="text-muted-foreground">
            {author
              ? `Ajoutée par ${author.email === person?.email ? "toi" : author.name}`
              : "Demandé"}{" "}
            le {formatDate(reservation.requestedOn)}
          </span>
          {reservation.email && (
            <a
              href={`mailto:${reservation.email}`}
              className="rounded-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {reservation.email}
            </a>
          )}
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
            error={error ? "Indique un motif." : undefined}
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
    getBookings(trucks, reservations, today),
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
  const today = useToday()
  const bookings = getBookings(trucks, reservations, today)
  const conflictFor =
    (resource: "truckId" | "trailerId") => (candidate: string) =>
      findConflict(
        bookings,
        resource,
        candidate,
        reservation.from,
        reservation.to
      )

  // Les véhicules demandés ne sont proposés que s'ils sont encore libres.
  const [truckIds, setTruckIds] = React.useState(reservation.truckIds)
  const [trailerIds, setTrailerIds] = React.useState(reservation.trailerIds)
  const chosenTrucks = truckIds.filter((id) => !conflictFor("truckId")(id))
  const chosenTrailers = trailerIds.filter(
    (id) => !conflictFor("trailerId")(id)
  )

  const who = `${reservation.requester}, ${reservation.action.toLowerCase()} à ${reservation.place}`
  const wanted = trucks.filter(({ id }) => reservation.truckIds.includes(id))
  const missing = wanted.filter(({ id }) => conflictFor("truckId")(id))
  const several = reservation.truckCount > 1

  return (
    <ReservationRow
      reservation={reservation}
      trucks={trucks.filter(({ id }) => chosenTrucks.includes(id))}
      trailers={trailers.filter(({ id }) => chosenTrailers.includes(id))}
    >
      <div className="grid gap-3">
        <p className="text-sm font-medium">
          {several
            ? `Camions (${chosenTrucks.length} sur ${reservation.truckCount} demandés)`
            : "Camion"}
          {wanted.length > 0 && (
            <span className="font-normal text-muted-foreground">
              {" "}
              (le demandeur voulait {formatList(wanted.map(({ name }) => name))}
              {missing.length > 0 &&
                (wanted.length > 1
                  ? `, pas libre sur ces dates : ${formatList(missing.map(({ name }) => name))}`
                  : ", pas libre sur ces dates")}
              )
            </span>
          )}
        </p>
        <VehiclePicker
          label="Camions attribués"
          name={`truck-${reservation.id}`}
          options={truckOptions(trucks, conflictFor("truckId"))}
          max={reservation.truckCount}
          value={chosenTrucks}
          onChange={(ids) => {
            setTruckIds(ids)
            setTrailerIds(chosenTrailers.slice(0, Math.max(1, ids.length)))
          }}
          wide
        />
        <p className="mt-2 text-sm font-medium">Remorque (facultatif)</p>
        <VehiclePicker
          label="Remorques"
          name={`trailer-${reservation.id}`}
          options={trailerOptions(trailers, conflictFor("trailerId"))}
          max={Math.max(1, chosenTrucks.length)}
          value={chosenTrailers}
          onChange={setTrailerIds}
          wide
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
            disabled={chosenTrucks.length === 0}
            onClick={() => {
              accept(reservation.id, chosenTrucks, chosenTrailers)
              onDone(`Demande acceptée : ${who}.`)
            }}
          >
            <Check aria-hidden />
            Accepter
          </Button>
        </div>
      </div>
    </ReservationRow>
  )
}

/** Réservation sans rien à décider : déjà traitée, ou consultée sans être admin. */
function HandledReservation({
  reservation,
  onDone,
}: {
  reservation: Reservation
  onDone: (message: string) => void
}) {
  const { trucks, trailers } = useTrucks()
  const { reopen } = useReservations()
  const person = usePerson()
  const own =
    person && (reservation.author?.email ?? reservation.email) === person.email
  return (
    <ReservationRow
      reservation={reservation}
      muted={reservation.status === "refusée"}
      trucks={trucks.filter(({ id }) => reservation.truckIds.includes(id))}
      trailers={trailers.filter(({ id }) =>
        reservation.trailerIds.includes(id)
      )}
    >
      {person && (canManage(person.profile) || own) && (
        <div className="flex flex-wrap gap-2">
          {canManage(person.profile) && (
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
          )}
          <CancelReservation
            reservation={reservation}
            onDone={() => onDone("Réservation annulée.")}
          />
        </div>
      )}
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
  const person = usePerson()
  const manager = Boolean(person && canManage(person.profile))
  const [message, setMessage] = React.useState("")

  return (
    <Tabs
      defaultValue={manager ? "en attente" : "acceptée"}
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
          manager && status === "en attente"
            ? PendingReservation
            : HandledReservation

        return (
          <TabsContent key={status} value={status}>
            {manager && status === "en attente" && <OverloadNotice />}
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
