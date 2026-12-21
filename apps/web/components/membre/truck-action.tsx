"use client"

import {
  CalendarCheck,
  CalendarClock,
  Check,
  ChevronRight,
  LocateFixed,
  Truck as TruckIcon,
  UserRound,
  Wrench,
} from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

import { FormField, Select } from "@/components/form-fields"
import { LicensePlate } from "@/components/license-plate"
import { BigButton } from "@/components/membre/big-button"
import { CharterDialog } from "@/components/membre/charter-dialog"
import { DriverNameField } from "@/components/membre/driver-name-field"
import { ReportProblem } from "@/components/membre/report-problem"
import { ChoiceChips, Step } from "@/components/membre/request-form"
import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { TruckStatusBadge } from "@/components/status-badge"
import { TeamLabel } from "@/components/team-swatch"
import { TruckStage } from "@/components/truck-stage"
import { useTrucks } from "@/components/trucks-provider"
import {
  saveDriverName,
  useDriverName,
  useStoredMember,
} from "@/hooks/use-member"
import { useToday } from "@/hooks/use-today"
import { addDays, formatDate, formatKm, formatPeriod } from "@/lib/format"
import { createId } from "@/lib/id"
import { nowTime } from "@/lib/member"
import type { Coordinates } from "@/lib/places"
import { findReservationTrip, type Reservation } from "@/lib/reservations"
import {
  findCurrentTrip,
  findDowntime,
  tripTitle,
  truckModels,
  type Truck,
} from "@/lib/trucks"

function parseKm(value: string) {
  const digits = value.replace(/\s/g, "")
  return /^\d{1,7}$/.test(digits) ? Number(digits) : null
}

function KmField({
  label,
  value,
  error,
  autoFocus,
  onChange,
}: {
  label: string
  value: string
  error?: string
  autoFocus?: boolean
  onChange: (value: string) => void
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
            autoFocus={autoFocus}
            value={value}
            onChange={(event) => onChange(event.target.value)}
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

function Done({
  title,
  text,
  truck,
  moving,
  onBack,
}: {
  title: string
  text: string
  truck: Truck
  moving: boolean
  onBack: () => void
}) {
  const member = useStoredMember()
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
      {member && (
        <BigButton nativeButton={false} render={<Link href="/membre" />}>
          Retour à l’accueil
        </BigButton>
      )}
      <Button
        variant="ghost"
        className="h-12 text-[0.9375rem] text-primary"
        onClick={onBack}
      >
        Revenir à {truck.name}
      </Button>
    </div>
  )
}

function ReservationCard({ reservation }: { reservation: Reservation }) {
  return (
    <div className="grid gap-1 text-[0.9375rem]">
      <p className="text-lg leading-snug font-bold tracking-tight">
        {reservation.action} à {reservation.place}
      </p>
      <p>{formatPeriod(reservation.from, reservation.to)}</p>
      <p className="text-muted-foreground">
        Réservé par {reservation.requester}
      </p>
      <p className="mt-1 text-sm">
        <TeamLabel team={reservation.team} />
      </p>
    </div>
  )
}

type Mode = "sans réservation" | "avec réservation"

/** Premier écran après le scan, tant que le camion n'est pas parti. */
function ChooseMode({
  immobilized,
  reservations,
  onChoose,
}: {
  immobilized: boolean
  /** Réservations du camion pas encore parties. */
  reservations: Reservation[]
  onChoose: (mode: Mode) => void
}) {
  const [first] = reservations
  const choices = [
    {
      mode: "sans réservation",
      icon: TruckIcon,
      title: "Conduire sans réservation",
      detail: "Petite course, stage…",
      disabled: immobilized,
    },
    {
      mode: "avec réservation",
      icon: CalendarCheck,
      title: "Sélectionne ta réservation",
      detail:
        reservations.length > 1
          ? `${reservations.length} réservations`
          : first
            ? `${first.action} à ${first.place}, ${formatPeriod(first.from, first.to)}`
            : "Aucune réservation",
      disabled: immobilized || !first,
    },
  ] as const

  return (
    <div className="grid gap-3">
      {choices.map(({ mode, icon: Icon, title, detail, disabled }) => (
        <button
          key={mode}
          type="button"
          disabled={disabled}
          onClick={() => onChoose(mode)}
          className="flex min-h-24 items-center gap-4 rounded-2xl border bg-card p-4 text-left transition-[border-color,scale] duration-200 outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:bg-muted/40 disabled:text-muted-foreground"
        >
          <span
            className={cn(
              "flex size-14 shrink-0 items-center justify-center rounded-xl",
              disabled
                ? "bg-muted text-muted-foreground"
                : "bg-primary text-primary-foreground"
            )}
          >
            <Icon aria-hidden className="size-7" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug font-bold tracking-tight">
              {title}
            </span>
            <span className="mt-0.5 block text-[0.9375rem] text-muted-foreground">
              {detail}
            </span>
          </span>
          {!disabled && (
            <ChevronRight
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground"
            />
          )}
        </button>
      ))}
    </div>
  )
}

/** Le conducteur touche sa réservation, même si elle n'a pas encore commencé. */
function ChooseReservation({
  options,
  onChoose,
  onBack,
}: {
  options: Reservation[]
  /** null pour partir sans réservation. */
  onChoose: (id: string | null) => void
  onBack: () => void
}) {
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold tracking-tight">
        Sélectionne ta réservation
      </h2>
      {options.map((reservation) => (
        <button
          key={reservation.id}
          type="button"
          onClick={() => onChoose(reservation.id)}
          className="flex items-center gap-3 rounded-xl border p-4 text-left transition-[border-color,scale] outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          <span className="min-w-0 flex-1">
            <ReservationCard reservation={reservation} />
          </span>
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground"
          />
        </button>
      ))}
      <BigButton variant="outline" onClick={() => onChoose(null)}>
        Conduire sans réservation
      </BigButton>
      <Button
        variant="ghost"
        className="h-11 text-[0.9375rem] text-primary"
        onClick={onBack}
      >
        Retour
      </Button>
    </div>
  )
}

/** Départ : sur une réservation tout est déjà connu, sinon on demande juste le motif. */
function TakeForm({
  truck,
  reservation,
  upcoming,
  name,
  onNameChange,
  onBack,
  onDone,
}: {
  truck: Truck
  reservation: Reservation | undefined
  /** Réservations de ce camion pas encore parties. */
  upcoming: Reservation[]
  name: string
  onNameChange: (name: string) => void
  /** Revenir au premier choix. */
  onBack: () => void
  onDone: (text: string) => void
}) {
  const today = useToday()!
  const member = useStoredMember()
  const { startTrip } = useTrucks()
  const { teamNames, teamInfo } = useSettings()
  const [team, setTeam] = React.useState(() =>
    member?.team && teamNames.includes(member.team) ? member.team : ""
  )
  const [reason, setReason] = React.useState("")
  const [place, setPlace] = React.useState("")
  const [back, setBack] = React.useState(today)
  /** Le lieu et le retour ne s'affichent que si on veut les changer. */
  const [details, setDetails] = React.useState(false)
  const [reading, setReading] = React.useState<
    "à vérifier" | "bon" | "corrigé"
  >("à vérifier")
  const [km, setKm] = React.useState("")
  const [askLower, setAskLower] = React.useState(false)
  const [askCharter, setAskCharter] = React.useState(false)
  const [errors, setErrors] = React.useState<
    Partial<Record<"name" | "team" | "reason" | "km", string>>
  >({})
  const form = React.useRef<HTMLFormElement>(null)

  const typed = parseKm(km)
  const gap = typed === null ? 0 : typed - truck.mileage
  // Prévient si le camion est attendu aujourd'hui, demain, ou avant le retour prévu ;
  // pris en avance, si quelqu'un d'autre l'a réservé avant.
  const tomorrow = addDays(today, 1)
  const nextBooking = reservation
    ? upcoming.find(
        ({ id, from }) => id !== reservation.id && from <= reservation.from
      )
    : upcoming.find(({ from }) => from <= (back > tomorrow ? back : tomorrow))

  const clear = (field: keyof typeof errors) =>
    setErrors((current) => ({ ...current, [field]: undefined }))

  const startKm = reading === "bon" ? truck.mileage : typed
  const action = reason.trim()

  /** Vérifie la saisie, puis fait lire la charte. */
  function check(lowerConfirmed: boolean) {
    const next: typeof errors = {}
    if (!reservation && !action)
      next.reason = "Indique pourquoi tu prends le camion."
    if (!name.trim()) next.name = "Indique ton nom."
    if (!reservation && !team) next.team = "Choisis ta catégorie."
    if (reading === "à vérifier") next.km = "Regarde le compteur et réponds."
    else if (startKm === null) next.km = "Recopie le compteur, en chiffres."
    setErrors(next)
    const first = (["name", "team", "reason", "km"] as const).find(
      (f) => next[f]
    )
    if (first || startKm === null) {
      form.current
        ?.querySelector<HTMLElement>(`[data-field="${first}"]`)
        ?.focus()
      return
    }
    if (startKm < truck.mileage && !lowerConfirmed) {
      setAskLower(true)
      return
    }
    setAskCharter(true)
  }

  function leave() {
    if (startKm === null) return
    const driver = name.trim()
    startTrip(truck, {
      id: createId(),
      driver,
      driverEmail: member?.name === driver ? member.email : undefined,
      reservationId: reservation?.id,
      action: reservation?.action ?? action,
      team: reservation?.team ?? team,
      place: reservation?.place ?? (place.trim() || null),
      from: today,
      to: reservation?.to ?? (back > today ? back : today),
      startTime: nowTime(),
      endTime: null,
      startKm,
      previousKm: startKm === truck.mileage ? undefined : truck.mileage,
      endKm: null,
      startPlace: truck.position ?? truck.site,
      endPlace: null,
    })
    saveDriverName(driver)
    onDone(
      `Départ à ${formatKm(startKm)} km. Au retour, scanne à nouveau le QR code.`
    )
  }

  return (
    <form
      ref={form}
      noValidate
      className="grid gap-7"
      onSubmit={(event) => {
        event.preventDefault()
        check(false)
      }}
    >
      <div className="flex items-start justify-between gap-3 rounded-xl bg-stage px-4 py-3 text-[0.9375rem]">
        <div>
          {reservation ? (
            <>
              <p className="font-semibold">
                {reservation.action} à {reservation.place}
              </p>
              <p>{formatPeriod(reservation.from, reservation.to)}</p>
            </>
          ) : (
            <p className="font-semibold">Sans réservation</p>
          )}
        </div>
        <button
          type="button"
          onClick={onBack}
          className="-my-1.5 h-11 shrink-0 rounded-sm px-2 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Changer
        </button>
      </div>

      {nextBooking && (
        <p className="flex items-start gap-3 rounded-xl bg-status-taken-soft px-4 py-3 text-[0.9375rem] text-status-taken">
          <CalendarClock aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            <span className="font-semibold">
              {nextBooking.from <= today
                ? "Réservé aujourd’hui, à rendre avant le départ"
                : nextBooking.from === tomorrow
                  ? "Réservé demain, à rendre ce soir"
                  : `Réservé le ${formatDate(nextBooking.from)}, à rendre avant`}
            </span>
            <span className="block">
              {nextBooking.action} à {nextBooking.place},{" "}
              {nextBooking.requester}
            </span>
          </span>
        </p>
      )}

      <Step number={1} title="Qui conduit ?">
        <DriverNameField
          value={name}
          error={errors.name}
          onChange={(value) => {
            onNameChange(value)
            clear("name")
          }}
        />
        {!reservation && (
          <FormField name="team" label="Catégorie" error={errors.team}>
            {(control) => (
              <Select
                {...control}
                data-field="team"
                className="[&_select]:h-12 [&_select]:text-base [&_svg]:top-4"
                value={team}
                onChange={(event) => {
                  setTeam(event.target.value)
                  clear("team")
                }}
              >
                <option value="" disabled>
                  Choisis
                </option>
                {teamNames.map((code) => (
                  <option key={code} value={code}>
                    {teamInfo(code).label}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        )}
      </Step>

      {!reservation && (
        <Step number={2} title="Pour quoi ?">
          <FormField name="reason" label="Motif" error={errors.reason}>
            {(control) => (
              <Input
                {...control}
                data-field="reason"
                autoComplete="off"
                className="h-12 text-base"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value)
                  clear("reason")
                }}
              />
            )}
          </FormField>
          {details ? (
            <>
              <FormField name="place" label="Lieu (facultatif)">
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="off"
                    className="h-12 text-base"
                    value={place}
                    onChange={(event) => setPlace(event.target.value)}
                  />
                )}
              </FormField>
              <FormField name="back" label="Retour prévu">
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    min={today}
                    className="h-12 text-base"
                    value={back}
                    onChange={(event) => setBack(event.target.value)}
                  />
                )}
              </FormField>
            </>
          ) : (
            <p className="flex items-center justify-between gap-3 text-[0.9375rem]">
              Retour prévu aujourd’hui
              <button
                type="button"
                aria-label="Modifier le retour ou le lieu"
                onClick={() => setDetails(true)}
                className="h-11 rounded-sm px-2 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Modifier
              </button>
            </p>
          )}
        </Step>
      )}

      <Step number={reservation ? 2 : 3} title="Compteur de départ">
        {reading === "corrigé" ? (
          <>
            <KmField
              label="Kilométrage affiché"
              value={km}
              autoFocus
              error={errors.km}
              onChange={(value) => {
                setKm(value)
                setAskLower(false)
                clear("km")
              }}
            />
            <p className="-mt-1 text-sm text-muted-foreground">
              Dernier relevé : {formatKm(truck.mileage)} km
              {gap > 0 && `, soit ${formatKm(gap)} km de plus`}
            </p>
          </>
        ) : (
          <>
            <p className="-mb-2 text-sm text-muted-foreground">
              Dernier relevé
            </p>
            <p className="text-3xl font-bold tracking-tight tabular-nums">
              {formatKm(truck.mileage)}
              <span className="ml-1.5 text-base font-medium text-muted-foreground">
                km
              </span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                data-field="km"
                aria-pressed={reading === "bon"}
                className={cn(
                  "h-13 rounded-xl text-base",
                  reading === "bon" &&
                    "border-status-available bg-status-available-soft text-status-available hover:bg-status-available-soft hover:text-status-available"
                )}
                onClick={() => {
                  setReading("bon")
                  clear("km")
                }}
              >
                {reading === "bon" && <Check aria-hidden className="size-5" />}
                C’est le bon
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-13 rounded-xl text-base"
                onClick={() => {
                  setReading("corrigé")
                  clear("km")
                }}
              >
                Corriger
              </Button>
            </div>
            <p
              role="alert"
              className="text-[0.8125rem] text-status-alert empty:hidden"
            >
              {errors.km}
            </p>
          </>
        )}
      </Step>

      {askLower && typed !== null ? (
        <div
          role="alert"
          className="grid gap-3 rounded-xl bg-status-service-soft p-4 text-[0.9375rem] text-status-service"
        >
          <p>
            <span className="font-semibold">
              {formatKm(-gap)} km de moins que le dernier relevé.
            </span>{" "}
            Le compteur affiche bien {formatKm(typed)} km ?
          </p>
          <BigButton type="button" onClick={() => check(true)}>
            Oui, prendre le camion
          </BigButton>
        </div>
      ) : (
        <BigButton type="submit">Prendre le camion</BigButton>
      )}
      <CharterDialog
        open={askCharter}
        onOpenChange={setAskCharter}
        onAccept={leave}
      />
    </form>
  )
}

/** Retour du camion, depuis n'importe quel téléphone : seul le compteur est obligatoire. */
function ReturnForm({
  truck,
  report,
  onDone,
}: {
  truck: Truck
  report: React.ReactNode
  onDone: (text: string) => void
}) {
  const today = useToday()!
  const { endTrip } = useTrucks()
  const trip = findCurrentTrip(truck)!
  const places = [
    ...new Set([truck.site, trip.startPlace, trip.place ?? truck.site]),
  ]
  const [place, setPlace] = React.useState<string>(truck.site)
  const [km, setKm] = React.useState("")
  const [coordinates, setCoordinates] = React.useState<Coordinates | null>(null)
  const [locating, setLocating] = React.useState(false)
  const [error, setError] = React.useState<string>()
  const endKm = parseKm(km)
  const driven = endKm === null ? null : endKm - trip.startKm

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
        if (endKm === null || endKm < trip.startKm) {
          setError(
            endKm === null
              ? "Recopie le compteur, en chiffres."
              : `Au départ, le compteur était à ${formatKm(trip.startKm)} km.`
          )
          event.currentTarget
            .querySelector<HTMLElement>('[data-field="km"]')
            ?.focus()
          return
        }
        endTrip(
          truck,
          {
            // Immobilisé pendant le trajet : il ne redevient pas disponible au retour.
            status: findDowntime(truck, today) ? "maintenance" : "disponible",
            mileage: endKm,
            position: place,
            positionCoordinates: coordinates,
          },
          { ...trip, to: today, endKm, endTime: nowTime(), endPlace: place }
        )
        onDone(`${formatKm(endKm - trip.startKm)} km parcourus.`)
      }}
    >
      <div className="grid gap-1 rounded-xl bg-status-taken-soft px-4 py-3 text-[0.9375rem] text-status-taken">
        <p className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <UserRound aria-hidden className="size-5 shrink-0" />
          {trip.driver}
        </p>
        <p className="font-semibold">{tripTitle(trip)}</p>
        <p>
          Parti le {formatDate(trip.from)} à {trip.startTime}
        </p>
      </div>

      <Step number={1} title="Compteur">
        <dl className="flex items-baseline justify-between gap-3 rounded-xl border px-4 py-3">
          <dt className="text-[0.9375rem]">Compteur de départ</dt>
          <dd className="text-xl font-bold tracking-tight tabular-nums">
            {formatKm(trip.startKm)}
            <span className="ml-1 text-sm font-medium text-muted-foreground">
              km
            </span>
          </dd>
        </dl>
        <KmField
          label="Compteur d’arrivée"
          value={km}
          error={error}
          onChange={(value) => {
            setKm(value)
            setError(undefined)
          }}
        />
        <p
          aria-live="polite"
          className="-mt-1 text-[0.9375rem] font-semibold empty:hidden"
        >
          {driven !== null && driven >= 0 && `${formatKm(driven)} km parcourus`}
        </p>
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

      <Step number={3} title="Un problème technique ?">
        {report}
      </Step>

      <BigButton type="submit">Rendre le camion</BigButton>
    </form>
  )
}

/** Écran ouvert par le QR code du camion : ni compte ni e-mail. */
export function TruckAction({ id }: { id: string }) {
  const today = useToday()
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const knownName = useDriverName()
  /** Nom en cours de saisie, commun au départ et au signalement. */
  const [typedName, setTypedName] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<Mode>()
  /** Réservation confirmée par le conducteur. */
  const [choice, setChoice] = React.useState<string>()
  const [done, setDone] = React.useState<{
    title: string
    text: string
    moving: boolean
  } | null>(null)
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

  const name = typedName ?? knownName
  const report = (
    <ReportProblem truck={truck} name={name} onNameChange={setTypedName} />
  )
  if (done) {
    return (
      <div className="grid gap-3">
        <Done truck={truck} {...done} onBack={() => setDone(null)} />
        {report}
      </div>
    )
  }

  const trip = findCurrentTrip(truck)
  const downtime = findDowntime(truck, today)
  const immobilized = truck.status === "maintenance" || Boolean(downtime)
  // Réservations acceptées pour ce camion, quel que soit le demandeur, et pas encore parties.
  const upcoming = reservations
    .filter(
      (item) =>
        item.status === "acceptée" &&
        item.truckIds.includes(truck.id) &&
        item.to >= today &&
        !findReservationTrip(truck, item)
    )
    .sort((a, b) => a.from.localeCompare(b.from))
  const chosen = upcoming.find((item) => item.id === choice)

  function restart() {
    setMode(undefined)
    setChoice(undefined)
  }

  const finish = (title: string, moving: boolean) => (text: string) => {
    setDone({ title, text, moving })
    restart()
    window.scrollTo({ top: 0 })
  }

  let body: React.ReactNode
  if (trip) {
    body = (
      <ReturnForm
        key={trip.id}
        truck={truck}
        report={report}
        onDone={finish("Camion rendu", false)}
      />
    )
  } else if (immobilized || !mode) {
    body = (
      <div className="grid gap-4">
        {immobilized && (
          <p className="flex items-start gap-3 rounded-xl bg-status-service-soft px-4 py-3 text-[0.9375rem] text-status-service">
            <Wrench aria-hidden className="mt-0.5 size-5 shrink-0" />
            <span>
              <span className="font-semibold">
                Camion immobilisé, ne le prends pas
              </span>
              {downtime && (
                <span className="block">
                  {downtime.reason}, jusqu’au {formatDate(downtime.to)}
                </span>
              )}
            </span>
          </p>
        )}
        <ChooseMode
          immobilized={immobilized}
          reservations={upcoming}
          onChoose={setMode}
        />
      </div>
    )
  } else if (mode === "avec réservation" && upcoming.length > 0 && !chosen) {
    body = (
      <ChooseReservation
        options={upcoming}
        onChoose={(id) => {
          if (id) setChoice(id)
          else setMode("sans réservation")
        }}
        onBack={restart}
      />
    )
  } else {
    body = (
      <TakeForm
        key={chosen?.id ?? "libre"}
        truck={truck}
        reservation={chosen}
        upcoming={upcoming}
        name={name}
        onNameChange={setTypedName}
        onBack={restart}
        onDone={finish("Bonne route !", true)}
      />
    )
  }

  return (
    <>
      <section className="-mx-4 -mt-5 overflow-hidden border-b">
        <TruckStage
          model={truck.model}
          moving={Boolean(trip)}
          className="h-36 px-16 pt-6"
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
      <div className="mt-4 grid gap-3">{report}</div>
      <div className="mt-7">{body}</div>
    </>
  )
}
