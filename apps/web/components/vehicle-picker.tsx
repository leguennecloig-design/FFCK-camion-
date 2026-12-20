"use client"

import { Ban, Check } from "lucide-react"
import Image from "next/image"
import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

import type { Booking } from "@/lib/reservations"
import { trailerImage, type Trailer } from "@/lib/trailers"
import { truckModels, type Truck } from "@/lib/trucks"

export type VehicleOption = {
  id: string
  name: string
  image: { src: string; width: number; height: number }
  /** Ce qui s'affiche sous le nom quand le véhicule est libre. */
  note: string
  /** Ce qui l'occupe déjà sur ces dates. */
  conflict?: Booking
}

export function truckOptions(
  trucks: Truck[],
  conflictFor: (id: string) => Booking | undefined
): VehicleOption[] {
  return trucks.map((truck) => ({
    id: truck.id,
    name: truck.name,
    image: { src: truckModels[truck.model].image, width: 1418, height: 631 },
    note: `Libre, ${truck.seats ?? "?"} places`,
    conflict: conflictFor(truck.id),
  }))
}

export function trailerOptions(
  trailers: Trailer[],
  conflictFor: (id: string) => Booking | undefined
): VehicleOption[] {
  return trailers.map((trailer) => ({
    id: trailer.id,
    name: trailer.name,
    image: trailerImage,
    note: trailer.capacity
      ? `Libre, ${trailer.capacity} bateaux`
      : `Libre, ${trailer.site}`,
    conflict: conflictFor(trailer.id),
  }))
}

function busyLabel(conflict: Booking) {
  return conflict.kind === "immobilisé"
    ? conflict.title
    : `Pris : ${conflict.place}`
}

/** Choix d'un véhicule en petites cartes avec son image ; les véhicules déjà pris sont grisés. */
export function VehiclePicker({
  label,
  name,
  options,
  value,
  onChange,
  noneLabel,
  noneNote = "Rien à atteler",
  noneIcon,
  focusName,
  describedBy,
  className,
}: {
  label: string
  name: string
  options: VehicleOption[]
  value: string
  onChange: (id: string) => void
  /** Ajoute une première carte « sans » (pour la remorque). */
  noneLabel?: string
  noneNote?: string
  noneIcon?: React.ReactNode
  /** data-field posé sur le premier choix, pour y renvoyer le focus. */
  focusName?: string
  describedBy?: string
  className?: string
}) {
  const sorted = [...options].sort(
    (a, b) => Number(Boolean(a.conflict)) - Number(Boolean(b.conflict))
  )

  // Une fonction et non un composant : sinon chaque rendu recrée les cartes et le focus se perd.
  function renderCard({
    id,
    first,
    disabled,
    picture,
    title,
    note,
    alert,
  }: {
    id: string
    first: boolean
    disabled: boolean
    picture: React.ReactNode
    title: string
    note: string
    alert?: boolean
  }) {
    const checked = value === id
    return (
      <label
        key={id}
        className={cn(
          "group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card transition-[border-color,box-shadow,translate] duration-200 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 motion-safe:hover:-translate-y-0.5",
          checked
            ? "border-primary shadow-[0_0_0_1px_var(--primary)]"
            : "hover:border-foreground/25",
          disabled &&
            "cursor-not-allowed bg-muted/40 motion-safe:hover:translate-y-0"
        )}
      >
        <input
          type="radio"
          name={name}
          value={id}
          data-field={first ? focusName : undefined}
          checked={checked}
          disabled={disabled}
          onChange={() => onChange(id)}
          className="sr-only"
        />
        <span className="relative flex h-16 items-end justify-center bg-stage px-3">
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-3 bg-road"
          />
          {picture}
          {checked && (
            <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground motion-safe:animate-pop">
              <Check aria-hidden className="size-3.5" />
            </span>
          )}
        </span>
        <span className="px-3 py-2">
          <span className="block truncate text-sm font-bold">{title}</span>
          <span
            className={cn(
              "block truncate text-xs",
              alert ? "text-status-alert" : "text-muted-foreground"
            )}
          >
            {note}
          </span>
        </span>
      </label>
    )
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy}
      className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3", className)}
    >
      {noneLabel !== undefined &&
        renderCard({
          id: "",
          first: true,
          disabled: false,
          title: noneLabel,
          note: noneNote,
          picture: noneIcon ?? (
            <Ban
              aria-hidden
              className="relative mb-4 size-6 text-muted-foreground"
              strokeWidth={1.5}
            />
          ),
        })}
      {sorted.map((option, index) => {
        const checked = value === option.id
        return renderCard({
          id: option.id,
          first: noneLabel === undefined && index === 0,
          disabled: Boolean(option.conflict),
          title: option.name,
          note: option.conflict ? busyLabel(option.conflict) : option.note,
          alert: Boolean(option.conflict),
          picture: (
            <Image
              src={option.image.src}
              alt=""
              width={option.image.width}
              height={option.image.height}
              sizes="120px"
              className={cn(
                "relative h-auto max-h-14 w-auto max-w-28 pb-1 transition-transform duration-300",
                checked && "motion-safe:-translate-y-0.5",
                option.conflict && "opacity-45 grayscale"
              )}
            />
          ),
        })
      })}
    </div>
  )
}
