"use client"

import { CalendarOff, Check, Shuffle } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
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
import { useToday } from "@/hooks/use-today"
import { addDays, formatPeriod } from "@/lib/format"
import { currentMember } from "@/lib/member"
import { findConflict, getBookings } from "@/lib/reservations"
import type { Team } from "@/lib/teams"

type Field = "dates" | "place"

export function Step({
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
      <legend className="mb-3 flex items-center gap-2.5 text-base font-bold">
        <span
          aria-hidden
          className="flex size-7 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground tabular-nums"
        >
          {number}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

/** Grosses pastilles à toucher, une seule active. */
export function ChoiceChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const checked = option === value
        return (
          <label
            key={option}
            className={cn(
              "flex h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] font-medium transition-[background-color,border-color,color,scale] duration-200 select-none active:scale-95 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              checked
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background hover:border-foreground/25"
            )}
          >
            <input
              type="radio"
              name={label}
              value={option}
              checked={checked}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {checked && (
              <Check aria-hidden className="size-4 motion-safe:animate-pop" />
            )}
            {option}
          </label>
        )
      })}
    </div>
  )
}

/** Le membre demande un camion ; la demande arrive chez le chef des camions. */
export function RequestForm() {
  const today = useToday()
  const { trucks, trailers } = useTrucks()
  const { reservations, add } = useReservations()
  const { teamNames, teamInfo, actions, requestsOpen } = useSettings()
  const [from, setFrom] = React.useState("")
  const [to, setTo] = React.useState("")
  const [action, setAction] = React.useState<string>(actions[0] ?? "")
  const [team, setTeam] = React.useState<Team>(currentMember.team)
  const [truckId, setTruckId] = React.useState("")
  const [trailerId, setTrailerId] = React.useState("")
  const [errors, setErrors] = React.useState<Partial<Record<Field, string>>>({})
  const [sent, setSent] = React.useState<string | null>(null)
  const form = React.useRef<HTMLFormElement>(null)

  React.useEffect(() => {
    if (today && !from) {
      // Par défaut : la semaine prochaine, un week-end.
      const start = addDays(today, 7)
      setFrom(start)
      setTo(addDays(start, 2))
    }
  }, [today, from])

  if (!today) return null

  const bookings = getBookings(trucks, reservations)
  const datesOk = Boolean(from && to && to >= from)
  const conflictFor = (resource: "truckId" | "trailerId") => (id: string) =>
    datesOk ? findConflict(bookings, resource, id, from, to) : undefined

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const place = String(
      new FormData(event.currentTarget).get("place") ?? ""
    ).trim()
    const next: Partial<Record<Field, string>> = {}
    if (!from || !to) next.dates = "Indique les deux dates."
    else if (to < from) next.dates = "Le retour doit être après le départ."
    else if (from < today!) next.dates = "Le départ est déjà passé."
    if (!place) next.place = "Indique où tu vas."
    setErrors(next)
    const first = (["dates", "place"] as const).find((field) => next[field])
    if (first) {
      form.current
        ?.querySelector<HTMLElement>(`[data-field="${first}"]`)
        ?.focus()
      return
    }

    add({
      requester: currentMember.name,
      club: currentMember.club,
      truckId: truckId && !conflictFor("truckId")(truckId) ? truckId : null,
      trailerId:
        trailerId && !conflictFor("trailerId")(trailerId) ? trailerId : null,
      from,
      to,
      action,
      team,
      place,
      status: "en attente",
      requestedOn: today!,
      refusalReason: null,
    })
    setSent(`${action} à ${place}, ${formatPeriod(from, to)}`)
    window.scrollTo({ top: 0 })
  }

  if (sent) {
    return (
      <div className="grid justify-items-center gap-4 pt-10 text-center">
        <span className="flex size-20 items-center justify-center rounded-full bg-status-available-soft text-status-available motion-safe:animate-pop">
          <Check aria-hidden className="size-10" strokeWidth={2.5} />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Demande envoyée</h1>
        <p className="max-w-xs text-[0.9375rem] text-muted-foreground">
          {sent}
        </p>
        <Button
          nativeButton={false}
          className="mt-4 h-13 w-full rounded-xl text-base font-semibold"
          render={<Link href="/membre" />}
        >
          Retour à l’accueil
        </Button>
      </div>
    )
  }

  if (!requestsOpen) {
    return (
      <div className="grid justify-items-center gap-3 pt-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <CalendarOff aria-hidden className="size-8" strokeWidth={1.75} />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Demandes fermées</h1>
        <p className="text-[0.9375rem] text-muted-foreground">
          Contacte le chef des camions.
        </p>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
        Demander un camion
      </h1>
      <form
        ref={form}
        noValidate
        onSubmit={handleSubmit}
        className="mt-6 grid gap-8"
      >
        <Step number={1} title="Quand ?">
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["from", "Départ", from],
                ["to", "Retour", to],
              ] as const
            ).map(([name, label, value]) => (
              <FormField key={name} name={name} label={label}>
                {(control) => (
                  <Input
                    {...control}
                    data-field={name === "from" ? "dates" : undefined}
                    type="date"
                    min={name === "to" ? from : today}
                    className="h-12 text-base"
                    value={value}
                    aria-invalid={errors.dates ? true : undefined}
                    aria-describedby="dates-error"
                    onChange={(event) => {
                      const next = event.target.value
                      if (name === "from") {
                        setFrom(next)
                        if (!to || to < next) setTo(next)
                      } else setTo(next)
                      setErrors((current) => ({ ...current, dates: undefined }))
                    }}
                  />
                )}
              </FormField>
            ))}
          </div>
          <p
            id="dates-error"
            className="text-[0.8125rem] text-status-alert empty:hidden"
          >
            {errors.dates}
          </p>
        </Step>

        <Step number={2} title="Pour quoi ?">
          <ChoiceChips
            label="Action"
            options={actions}
            value={action}
            onChange={setAction}
          />
          <FormField name="place" label="Lieu" error={errors.place}>
            {(control) => (
              <Input
                {...control}
                data-field="place"
                className="h-12 text-base"
                placeholder="Ex. Pau"
                autoComplete="off"
                onChange={() =>
                  setErrors((current) => ({ ...current, place: undefined }))
                }
              />
            )}
          </FormField>
          <FormField name="team" label="Équipe">
            {(control) => (
              <span className="flex items-center gap-2.5">
                <TeamSwatch team={team} />
                <Select
                  {...control}
                  className="flex-1 [&_select]:h-12 [&_select]:text-base [&_svg]:top-4"
                  value={team}
                  onChange={(event) => setTeam(event.target.value as Team)}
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
        </Step>

        <Step number={3} title="Quel camion ? (facultatif)">
          <VehiclePicker
            label="Camion souhaité"
            name="truck"
            noneLabel="Peu importe"
            noneNote=""
            noneIcon={
              <Shuffle
                aria-hidden
                className="relative mb-4 size-6 text-muted-foreground"
                strokeWidth={1.5}
              />
            }
            options={truckOptions(trucks, conflictFor("truckId"))}
            value={truckId}
            onChange={setTruckId}
          />
          <p className="mt-2 text-sm font-medium">Remorque</p>
          <VehiclePicker
            label="Remorque"
            name="trailer"
            noneLabel="Sans remorque"
            options={trailerOptions(trailers, conflictFor("trailerId"))}
            value={trailerId}
            onChange={setTrailerId}
          />
        </Step>

        <div className="sticky bottom-20 z-20 -mx-4 bg-gradient-to-t from-background via-background to-transparent px-4 pt-6 pb-2">
          <Button
            type="submit"
            className="h-13 w-full rounded-xl text-base font-semibold"
          >
            Envoyer la demande
          </Button>
        </div>
      </form>
    </>
  )
}
