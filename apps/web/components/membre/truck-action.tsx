"use client"

import {
  Camera,
  Check,
  CircleAlert,
  LocateFixed,
  MapPin,
  Wrench,
} from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

import { FormField, Textarea } from "@/components/form-fields"
import { LicensePlate } from "@/components/license-plate"
import { ChoiceChips, Step } from "@/components/membre/request-form"
import { useReservations } from "@/components/reservations-provider"
import { TruckStatusBadge } from "@/components/status-badge"
import { TruckStage } from "@/components/truck-stage"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { addDays, formatDate, formatKm, formatPeriod } from "@/lib/format"
import { currentMember, memberActions, nowTime } from "@/lib/member"
import type { Coordinates } from "@/lib/places"
import type { Reservation } from "@/lib/reservations"
import { truckModels, type Issue, type Truck } from "@/lib/trucks"

const problemKinds = ["Choc", "Voyant allumé", "Pneu", "Propreté", "Autre"]

function BigButton(props: React.ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      className={cn(
        "h-13 w-full rounded-xl text-base font-semibold",
        props.className
      )}
    />
  )
}

function KmField({
  label,
  defaultValue,
  error,
  onInput,
}: {
  label: string
  defaultValue?: number
  error?: string
  onInput: () => void
}) {
  return (
    <FormField name="km" label={label} error={error}>
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            data-field="km"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={defaultValue}
            onChange={onInput}
            className="h-14 pr-12 text-2xl font-bold tracking-tight tabular-nums md:text-2xl"
          />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-medium text-muted-foreground">
            km
          </span>
        </div>
      )}
    </FormField>
  )
}

function readKm(form: HTMLFormElement) {
  const raw = String(new FormData(form).get("km") ?? "").replace(/\s/g, "")
  return /^\d{1,7}$/.test(raw) ? Number(raw) : null
}

/** Choix d'un problème : type, description et photo prise avec le téléphone. */
function ProblemFields({
  error,
  onInput,
}: {
  error?: string
  onInput: () => void
}) {
  const [kind, setKind] = React.useState(problemKinds[0]!)
  const [photo, setPhoto] = React.useState<string | null>(null)

  return (
    <div className="grid gap-4 motion-safe:animate-fade-up">
      <input type="hidden" name="kind" value={kind} />
      <ChoiceChips
        label="Type de problème"
        options={problemKinds}
        value={kind}
        onChange={setKind}
      />
      <FormField name="description" label="Ce qui s’est passé" error={error}>
        {(control) => (
          <Textarea
            {...control}
            data-field="description"
            placeholder="Ex. rayure sur la porte arrière gauche"
            className="text-base"
            onChange={onInput}
          />
        )}
      </FormField>
      <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu local de la photo
          <img
            src={photo}
            alt="Photo jointe"
            className="size-14 rounded-lg object-cover"
          />
        ) : (
          <span className="flex size-10 items-center justify-center rounded-full bg-stage text-primary">
            <Camera aria-hidden className="size-5" />
          </span>
        )}
        <span className="text-[0.9375rem] font-medium">
          {photo ? "Changer la photo" : "Prendre une photo"}
          <span className="block text-sm font-normal text-muted-foreground">
            Facultatif, mais ça aide beaucoup
          </span>
        </span>
        <input
          type="file"
          name="photo"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            setPhoto(file ? URL.createObjectURL(file) : null)
          }}
        />
      </label>
    </div>
  )
}

function readIssue(form: HTMLFormElement, today: string): Issue {
  const data = new FormData(form)
  const photo = data.get("photo")
  return {
    date: today,
    description: `${data.get("kind")} : ${String(data.get("description")).trim()}`,
    author: currentMember.name,
    status: "ouvert",
    photo:
      photo instanceof File && photo.size > 0
        ? URL.createObjectURL(photo)
        : null,
  }
}

function Done({
  title,
  text,
  truck,
  moving,
}: {
  title: string
  text: string
  truck: Truck
  moving: boolean
}) {
  return (
    <div className="grid gap-5 text-center">
      <div className="overflow-hidden rounded-2xl border">
        <TruckStage
          model={truck.model}
          moving={moving}
          className="h-40 px-10 pt-6"
          sizes="400px"
        />
      </div>
      <span className="mx-auto -mt-12 flex size-16 items-center justify-center rounded-full bg-status-available text-white ring-4 ring-background motion-safe:animate-pop">
        <Check aria-hidden className="size-8" strokeWidth={2.5} />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mx-auto max-w-xs text-[0.9375rem] text-muted-foreground">
        {text}
      </p>
      <BigButton nativeButton={false} render={<Link href="/membre" />}>
        Retour à l’accueil
      </BigButton>
    </div>
  )
}

/** Prise du camion : l'action, le lieu et le kilométrage de départ. */
function TakeForm({
  truck,
  booking,
  onDone,
}: {
  truck: Truck
  booking: Reservation | undefined
  onDone: (text: string) => void
}) {
  const today = useToday()!
  const { updateTruck } = useTrucks()
  const [action, setAction] = React.useState(
    booking?.action ?? memberActions[0]
  )
  const [errors, setErrors] = React.useState<{ km?: string; place?: string }>(
    {}
  )

  return (
    <form
      noValidate
      className="grid gap-7"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const km = readKm(form)
        const place = String(new FormData(form).get("place") ?? "").trim()
        const next: typeof errors = {}
        if (km === null) next.km = "Recopie le compteur, en chiffres."
        else if (km < truck.mileage)
          next.km = `Le compteur ne peut pas être sous ${formatKm(truck.mileage)} km.`
        if (!place) next.place = "Indique où tu vas."
        setErrors(next)
        if (next.km || next.place) {
          form
            .querySelector<HTMLElement>(
              `[data-field="${next.km ? "km" : "place"}"]`
            )
            ?.focus()
          return
        }
        const back = String(new FormData(form).get("back") || today)
        updateTruck(truck.id, {
          status: "pris",
          mileage: km!,
          trips: [
            {
              driver: currentMember.name,
              action,
              team: booking?.team ?? currentMember.team,
              place,
              from: today,
              to: back,
              startTime: nowTime(),
              endTime: null,
              startKm: km!,
              endKm: null,
              startPlace: truck.position ?? truck.site,
              endPlace: null,
            },
            ...truck.trips,
          ],
        })
        onDone(
          `Départ enregistré à ${formatKm(km!)} km. Au retour, scanne de nouveau le QR code.`
        )
      }}
    >
      {booking ? (
        <p className="flex items-start gap-3 rounded-xl bg-status-available-soft px-4 py-3 text-[0.9375rem] text-status-available">
          <Check aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            <span className="font-semibold">Ta réservation est validée</span>
            <span className="block">
              {booking.action} à {booking.place},{" "}
              {formatPeriod(booking.from, booking.to)}
            </span>
          </span>
        </p>
      ) : (
        <p className="flex items-start gap-3 rounded-xl bg-status-service-soft px-4 py-3 text-[0.9375rem] text-status-service">
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          Pas de réservation à ton nom pour ce camion. Tu peux le prendre, le
          chef des camions sera prévenu.
        </p>
      )}

      <Step number={1} title="Pour quoi ?">
        <ChoiceChips
          label="Action"
          options={memberActions}
          value={action}
          onChange={setAction}
        />
        <FormField name="place" label="Lieu" error={errors.place}>
          {(control) => (
            <Input
              {...control}
              data-field="place"
              defaultValue={booking?.place}
              placeholder="Ex. Pau"
              autoComplete="off"
              className="h-12 text-base"
              onChange={() =>
                setErrors((current) => ({ ...current, place: undefined }))
              }
            />
          )}
        </FormField>
        <FormField name="back" label="Retour prévu">
          {(control) => (
            <Input
              {...control}
              type="date"
              min={today}
              defaultValue={booking?.to ?? addDays(today, 2)}
              className="h-12 text-base"
            />
          )}
        </FormField>
      </Step>

      <Step number={2} title="Compteur au départ">
        <KmField
          label="Kilométrage affiché"
          defaultValue={truck.mileage}
          error={errors.km}
          onInput={() =>
            setErrors((current) => ({ ...current, km: undefined }))
          }
        />
        <p className="-mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin aria-hidden className="size-4" />
          Départ de {truck.position ?? truck.site}
        </p>
      </Step>

      <BigButton type="submit">Prendre le camion</BigButton>
    </form>
  )
}

/** Retour du camion : kilométrage de fin, lieu, et problème éventuel. */
function ReturnForm({
  truck,
  onDone,
}: {
  truck: Truck
  onDone: (text: string) => void
}) {
  const today = useToday()!
  const { updateTruck } = useTrucks()
  const trip = truck.trips.find((candidate) => candidate.endKm === null)!
  const places = [...new Set([truck.site, trip.place])]
  const [place, setPlace] = React.useState(truck.site as string)
  const [coordinates, setCoordinates] = React.useState<Coordinates | null>(null)
  const [locating, setLocating] = React.useState(false)
  const [problem, setProblem] = React.useState(false)
  const [errors, setErrors] = React.useState<{
    km?: string
    description?: string
  }>({})

  function locate() {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCoordinates([coords.longitude, coords.latitude])
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 10_000 }
    )
  }

  return (
    <form
      noValidate
      className="grid gap-7"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const km = readKm(form)
        const next: typeof errors = {}
        if (km === null) next.km = "Recopie le compteur, en chiffres."
        else if (km < trip.startKm)
          next.km = `Au départ, le compteur était à ${formatKm(trip.startKm)} km.`
        if (
          problem &&
          !String(new FormData(form).get("description") ?? "").trim()
        )
          next.description = "Explique en quelques mots."
        setErrors(next)
        const first = (["km", "description"] as const).find((f) => next[f])
        if (first) {
          form.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus()
          return
        }
        const issue = problem ? readIssue(form, today) : null
        updateTruck(truck.id, {
          status: "disponible",
          mileage: km!,
          position: place,
          positionCoordinates: coordinates,
          trips: truck.trips.map((candidate) =>
            candidate === trip
              ? {
                  ...trip,
                  to: today,
                  endKm: km!,
                  endTime: nowTime(),
                  endPlace: place,
                }
              : candidate
          ),
          issues: issue ? [issue, ...truck.issues] : truck.issues,
        })
        const driven = km! - trip.startKm
        onDone(
          `${formatKm(driven)} km parcourus.${issue ? " Le problème est transmis au chef des camions." : ""}`
        )
      }}
    >
      <p className="rounded-xl bg-status-taken-soft px-4 py-3 text-[0.9375rem] text-status-taken">
        <span className="font-semibold">
          {trip.action} à {trip.place}
        </span>
        <span className="block">
          Parti le {formatDate(trip.from)} à {formatKm(trip.startKm)} km
        </span>
      </p>

      <Step number={1} title="Compteur au retour">
        <KmField
          label="Kilométrage affiché"
          error={errors.km}
          onInput={() =>
            setErrors((current) => ({ ...current, km: undefined }))
          }
        />
      </Step>

      <Step number={2} title="Où est garé le camion ?">
        <ChoiceChips
          label="Lieu de retour"
          options={places}
          value={place}
          onChange={setPlace}
        />
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-12 justify-start gap-2.5 rounded-xl px-4 text-[0.9375rem]",
            coordinates && "border-status-available text-status-available"
          )}
          onClick={locate}
          disabled={locating}
        >
          {coordinates ? (
            <Check aria-hidden className="size-5" />
          ) : (
            <LocateFixed aria-hidden className="size-5" />
          )}
          {coordinates
            ? "Position GPS enregistrée"
            : locating
              ? "Recherche de la position…"
              : "Ajouter ma position GPS"}
        </Button>
      </Step>

      <Step number={3} title="Tout va bien ?">
        <div className="grid grid-cols-2 gap-2">
          {[
            [false, "Oui, rien à signaler"],
            [true, "Signaler un problème"],
          ].map(([value, label]) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={problem === value}
              onClick={() => setProblem(value as boolean)}
              className={cn(
                "min-h-14 rounded-xl border px-3 text-[0.9375rem] font-medium transition-[background-color,border-color,color,scale] duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]",
                problem === value
                  ? value
                    ? "border-status-alert bg-status-alert-soft text-status-alert"
                    : "border-status-available bg-status-available-soft text-status-available"
                  : "hover:border-foreground/25"
              )}
            >
              {label as string}
            </button>
          ))}
        </div>
        {problem && (
          <ProblemFields
            error={errors.description}
            onInput={() =>
              setErrors((current) => ({ ...current, description: undefined }))
            }
          />
        )}
      </Step>

      <BigButton type="submit">Rendre le camion</BigButton>
    </form>
  )
}

/** Signalement seul, quand le camion n'est pas à prendre ou à rendre. */
function IssueForm({
  truck,
  onDone,
}: {
  truck: Truck
  onDone: (text: string) => void
}) {
  const today = useToday()!
  const { updateTruck } = useTrucks()
  const [error, setError] = React.useState<string>()

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        if (!String(new FormData(form).get("description") ?? "").trim()) {
          setError("Explique en quelques mots.")
          form.querySelector<HTMLElement>('[data-field="description"]')?.focus()
          return
        }
        updateTruck(truck.id, {
          issues: [readIssue(form, today), ...truck.issues],
        })
        onDone("Le chef des camions a reçu ton signalement.")
      }}
    >
      <ProblemFields error={error} onInput={() => setError(undefined)} />
      <BigButton type="submit">Envoyer le signalement</BigButton>
    </form>
  )
}

/** Écran ouvert par le QR code du camion. */
export function TruckAction({ id }: { id: string }) {
  const today = useToday()
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const [done, setDone] = React.useState<{
    title: string
    text: string
    moving: boolean
  } | null>(null)
  const [reporting, setReporting] = React.useState(false)
  const truck = trucks.find((candidate) => candidate.id === id)

  if (!today) return null
  if (!truck) {
    return (
      <div className="pt-10 text-center">
        <h1 className="text-2xl font-bold">Camion introuvable</h1>
        <p className="mt-2 text-muted-foreground">
          Le QR code ne correspond à aucun camion.
        </p>
      </div>
    )
  }
  if (done) return <Done truck={truck} {...done} />

  const trip = truck.trips.find((candidate) => candidate.endKm === null)
  const mine = trip?.driver === currentMember.name
  const downtime = truck.downtimes.find(
    ({ from, to }) => from <= today && to >= today
  )
  // Une réservation acceptée pour ce camion qui commence au plus tard demain.
  const booking = reservations.find(
    (item) =>
      item.requester === currentMember.name &&
      item.truckId === truck.id &&
      item.status === "acceptée" &&
      item.from <= addDays(today, 1) &&
      item.to >= today
  )

  const finish = (title: string, moving: boolean) => (text: string) => {
    setDone({ title, text, moving })
    window.scrollTo({ top: 0 })
  }

  let body: React.ReactNode
  if (reporting) {
    body = <IssueForm truck={truck} onDone={finish("Merci !", false)} />
  } else if (trip && mine) {
    body = (
      <ReturnForm
        truck={truck}
        onDone={finish("Camion rendu, merci !", false)}
      />
    )
  } else if (trip || truck.status === "maintenance") {
    body = (
      <div className="grid gap-4">
        <p className="flex items-start gap-3 rounded-xl bg-muted px-4 py-3 text-[0.9375rem]">
          {trip ? (
            <MapPin aria-hidden className="mt-0.5 size-5 shrink-0" />
          ) : (
            <Wrench
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-status-service"
            />
          )}
          <span>
            {trip ? (
              <>
                <span className="font-semibold">Pris par {trip.driver}</span>
                <span className="block text-muted-foreground">
                  {trip.action} à {trip.place}, retour le {formatDate(trip.to)}
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold">En maintenance</span>
                <span className="block text-muted-foreground">
                  {downtime?.reason ?? "Ne pas utiliser pour le moment"}
                </span>
              </>
            )}
          </span>
        </p>
        <BigButton variant="outline" onClick={() => setReporting(true)}>
          Signaler un problème
        </BigButton>
      </div>
    )
  } else {
    body = (
      <>
        <TakeForm
          truck={truck}
          booking={booking}
          onDone={finish("Bonne route !", true)}
        />
        <button
          type="button"
          onClick={() => setReporting(true)}
          className="mx-auto mt-6 block rounded-sm text-sm font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Signaler un problème sans partir
        </button>
      </>
    )
  }

  return (
    <>
      <section className="-mx-4 -mt-5 overflow-hidden border-b">
        <TruckStage
          model={truck.model}
          moving={Boolean(trip)}
          className="h-44 px-12 pt-8"
          sizes="420px"
        />
      </section>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
            {truck.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {truckModels[truck.model].label}
          </p>
        </div>
        <TruckStatusBadge status={truck.status} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <LicensePlate value={truck.plate} />
        <p className="text-xl font-bold tracking-tight tabular-nums">
          {formatKm(truck.mileage)}
          <span className="ml-1 text-sm font-medium text-muted-foreground">
            km
          </span>
        </p>
      </div>
      {reporting && (
        <h2 className="mt-7 mb-4 text-lg font-bold tracking-tight">
          Signaler un problème
        </h2>
      )}
      <div className={cn(!reporting && "mt-7")}>{body}</div>
    </>
  )
}
