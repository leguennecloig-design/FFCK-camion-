"use client"

import { Check, Plus } from "lucide-react"
import Link from "next/link"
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
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

import { FormField, Select } from "@/components/form-fields"
import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { TeamSwatch } from "@/components/team-swatch"
import { useTrucks } from "@/components/trucks-provider"
import {
  trailerOptions,
  truckOptions,
  VehiclePicker,
} from "@/components/vehicle-picker"
import { usePerson } from "@/hooks/use-access"
import { useToday } from "@/hooks/use-today"
import { canManage } from "@/lib/access"
import { formatList, formatPeriod } from "@/lib/format"
import { findConflict, getBookings } from "@/lib/reservations"
import type { Team } from "@/lib/teams"

type Field = "dates" | "truck" | "place" | "requester"

function Step({
  number,
  title,
  children,
}: {
  number: number
  title: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-3 flex items-center gap-2.5 text-[0.9375rem] font-bold">
        <span
          aria-hidden
          className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums"
        >
          {number}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

export type ReservationDefaults = {
  from?: string
  to?: string
  truckIds?: string[]
  trailerIds?: string[]
}

function ReservationForm({
  defaults = {},
  onAdded,
  onClose,
  onRestart,
}: {
  defaults?: ReservationDefaults
  /** Sans lui, un écran de confirmation s'affiche. */
  onAdded?: (id: string) => void
  onClose: () => void
  onRestart: () => void
}) {
  const today = useToday()
  const person = usePerson()
  const { trucks, trailers } = useTrucks()
  const { reservations, add } = useReservations()
  const { teamNames, teamInfo, actions } = useSettings()
  const [done, setDone] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<Partial<Record<Field, string>>>({})
  const [from, setFrom] = React.useState(defaults.from ?? today ?? "")
  const [to, setTo] = React.useState(defaults.to ?? today ?? "")
  const [truckIds, setTruckIds] = React.useState(defaults.truckIds ?? [])
  const [trailerIds, setTrailerIds] = React.useState(defaults.trailerIds ?? [])
  const [team, setTeam] = React.useState<Team>("CEL & PARA")
  const form = React.useRef<HTMLFormElement>(null)

  const bookings = getBookings(trucks, reservations, today)
  const datesOk = Boolean(from && to && to >= from)
  const conflictFor = (resource: "truckId" | "trailerId", id: string) =>
    datesOk ? findConflict(bookings, resource, id, from, to) : undefined

  const chosenTrucks = truckIds.filter((id) => !conflictFor("truckId", id))
  const chosenTrailers = trailerIds.filter(
    (id) => !conflictFor("trailerId", id)
  )

  function clear(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? "").trim()
    const place = text("place")
    const requester = text("requester")

    const next: Partial<Record<Field, string>> = {}
    if (!from || !to) next.dates = "Indique les deux dates."
    else if (to < from) next.dates = "Le retour doit être après le départ."
    if (chosenTrucks.length === 0) next.truck = "Choisis un camion libre."
    if (!place) next.place = "Indique où va le camion."
    if (!requester) next.requester = "Indique qui prend le camion."
    setErrors(next)

    const first = (["dates", "truck", "place", "requester"] as const).find(
      (field) => next[field]
    )
    if (first) {
      form.current
        ?.querySelector<HTMLElement>(`[data-field="${first}"]`)
        ?.focus()
      return
    }

    const action = text("action")
    const id = add({
      requester,
      email: null,
      truckIds: chosenTrucks,
      truckCount: chosenTrucks.length,
      trailerIds: chosenTrailers,
      from,
      to,
      action,
      team,
      place,
      status: "acceptée",
      requestedOn: today ?? from,
      refusalReason: null,
      author: person ? { name: person.name, email: person.email } : undefined,
    })
    if (onAdded) {
      onAdded(id)
      return
    }
    const names = trucks
      .filter((truck) => chosenTrucks.includes(truck.id))
      .map((truck) => truck.name)
    setDone(
      `${formatList(names)} ${names.length > 1 ? "sont réservés" : "est réservé"} pour ${requester}, ${action.toLowerCase()} à ${place}, ${formatPeriod(from, to)}.`
    )
  }

  return (
    <>
      {done ? (
        <div className="grid justify-items-center gap-4 py-6 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-status-available-soft text-status-available motion-safe:animate-pop">
            <Check aria-hidden className="size-7" strokeWidth={2.5} />
          </span>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Réservation ajoutée
          </DialogTitle>
          <DialogDescription className="max-w-sm text-[0.9375rem]">
            {done}
          </DialogDescription>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Button variant="outline" className="h-10 px-4" onClick={onRestart}>
              En ajouter une autre
            </Button>
            <Button
              nativeButton={false}
              className="h-10 px-4"
              render={<Link href="/calendrier" />}
              onClick={onClose}
            >
              Voir le calendrier
            </Button>
          </div>
        </div>
      ) : (
        <>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold tracking-tight">
              Nouvelle réservation
            </DialogTitle>
          </DialogHeader>
          <form
            ref={form}
            noValidate
            onSubmit={handleSubmit}
            className="grid gap-7"
          >
            <Step number={1} title="Quand ?">
              <div className="grid grid-cols-2 gap-4">
                <FormField name="from" label="Départ" error={undefined}>
                  {(control) => (
                    <Input
                      {...control}
                      data-field="dates"
                      type="date"
                      className="h-10"
                      value={from}
                      aria-invalid={errors.dates ? true : undefined}
                      aria-describedby="dates-error"
                      onChange={(event) => {
                        const value = event.target.value
                        setFrom(value)
                        if (!to || to < value) setTo(value)
                        clear("dates")
                      }}
                    />
                  )}
                </FormField>
                <FormField name="to" label="Retour" error={undefined}>
                  {(control) => (
                    <Input
                      {...control}
                      type="date"
                      className="h-10"
                      value={to}
                      min={from || undefined}
                      aria-invalid={errors.dates ? true : undefined}
                      aria-describedby="dates-error"
                      onChange={(event) => {
                        setTo(event.target.value)
                        clear("dates")
                      }}
                    />
                  )}
                </FormField>
              </div>
              <p
                id="dates-error"
                className="-mt-1 text-[0.8125rem] text-status-alert empty:hidden"
              >
                {errors.dates}
              </p>
            </Step>

            <Step number={2} title="Quels camions ?">
              <VehiclePicker
                label="Camions"
                name="truck"
                focusName="truck"
                describedBy="truck-error"
                options={truckOptions(trucks, (id) =>
                  conflictFor("truckId", id)
                )}
                value={chosenTrucks}
                onChange={(ids) => {
                  setTruckIds(ids)
                  setTrailerIds(
                    chosenTrailers.slice(0, Math.max(1, ids.length))
                  )
                  clear("truck")
                }}
              />
              <p
                id="truck-error"
                className="text-[0.8125rem] text-status-alert empty:hidden"
              >
                {errors.truck}
              </p>
              <p className="mt-2 text-sm font-medium">Remorque (facultatif)</p>
              <VehiclePicker
                label="Remorques"
                name="trailer"
                max={Math.max(1, chosenTrucks.length)}
                options={trailerOptions(trailers, (id) =>
                  conflictFor("trailerId", id)
                )}
                value={chosenTrailers}
                onChange={setTrailerIds}
              />
            </Step>

            <Step number={3} title="Pour qui ?">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField name="team" label="Équipe">
                  {(control) => (
                    <span className="flex items-center gap-2.5">
                      <TeamSwatch team={team} />
                      <Select
                        {...control}
                        className="flex-1"
                        value={team}
                        onChange={(event) =>
                          setTeam(event.target.value as Team)
                        }
                      >
                        {teamNames.map((name) => (
                          <option key={name} value={name}>
                            {teamInfo(name).label}
                          </option>
                        ))}
                      </Select>
                    </span>
                  )}
                </FormField>
                <FormField name="action" label="Motif">
                  {(control) => (
                    <Select {...control} defaultValue="Stage">
                      {actions.map((action) => (
                        <option key={action}>{action}</option>
                      ))}
                    </Select>
                  )}
                </FormField>
                <FormField name="place" label="Lieu" error={errors.place}>
                  {(control) => (
                    <Input
                      {...control}
                      data-field="place"
                      className="h-10"
                      autoComplete="off"
                      placeholder="Ex. Pau"
                      onChange={() => clear("place")}
                    />
                  )}
                </FormField>
                <FormField
                  name="requester"
                  label="Responsable"
                  error={errors.requester}
                >
                  {(control) => (
                    <Input
                      {...control}
                      data-field="requester"
                      className="h-10"
                      autoComplete="off"
                      placeholder="Nom et prénom"
                      defaultValue={
                        person && !canManage(person.profile)
                          ? person.name
                          : undefined
                      }
                      onChange={() => clear("requester")}
                    />
                  )}
                </FormField>
              </div>
            </Step>

            <DialogFooter className="-mx-6 -mb-6 px-6">
              <DialogClose
                render={<Button variant="outline" className="h-10 px-4" />}
              >
                Annuler
              </DialogClose>
              <Button type="submit" className="h-10 px-4">
                Réserver
              </Button>
            </DialogFooter>
          </form>
        </>
      )}
    </>
  )
}

/** Fenêtre de réservation ; le contenu repart de zéro à chaque ouverture. */
export function ReservationDialog({
  open,
  onOpenChange,
  trigger,
  defaults,
  onAdded,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: React.ReactNode
  defaults?: ReservationDefaults
  onAdded?: (id: string) => void
}) {
  const [round, setRound] = React.useState(0)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger}
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-2xl">
        <ReservationForm
          key={round}
          defaults={defaults}
          onAdded={onAdded}
          onClose={() => onOpenChange(false)}
          onRestart={() => setRound(round + 1)}
        />
      </DialogContent>
    </Dialog>
  )
}

/** Réservation acceptée tout de suite, pour les admins et les réservations directes. */
export function NewReservationDialog({
  defaultTruckId,
  label = "Nouvelle réservation",
  variant = "default",
}: {
  defaultTruckId?: string
  label?: string
  variant?: "default" | "outline"
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <ReservationDialog
      open={open}
      onOpenChange={setOpen}
      defaults={defaultTruckId ? { truckIds: [defaultTruckId] } : undefined}
      trigger={
        <DialogTrigger
          render={<Button variant={variant} className="h-10 gap-1.5 px-4" />}
        >
          <Plus
            aria-hidden
            className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
          />
          {label}
        </DialogTrigger>
      }
    />
  )
}
