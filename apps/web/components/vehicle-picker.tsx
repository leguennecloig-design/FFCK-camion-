"use client"

import { Check, MapPin } from "lucide-react"
import Image from "next/image"
import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

import { locateTruck } from "@/lib/places"
import type { Booking } from "@/lib/reservations"
import { trailerImage, type Trailer } from "@/lib/trailers"
import { sites, truckModels, type Site, type Truck } from "@/lib/trucks"

export type VehicleOption = {
  id: string
  name: string
  site: Site
  image: { src: string; width: number; height: number }
  /** Ce qui s'affiche sous le nom quand le véhicule est libre. */
  note: string
  /** Où il se trouve en ce moment, s'il n'est pas sur son site. */
  away?: string
  /** Ce qui l'occupe déjà sur ces dates. */
  conflict?: Booking
}

export function truckOptions(
  trucks: Truck[],
  conflictFor: (id: string) => Booking | undefined = () => undefined
): VehicleOption[] {
  return trucks.map((truck) => {
    const { place } = locateTruck(truck)
    return {
      id: truck.id,
      name: truck.name,
      site: truck.site,
      image: { src: truckModels[truck.model].image, width: 1418, height: 631 },
      note: truck.seats ? `${truck.seats} places` : "",
      away: place && place !== truck.site ? place : undefined,
      conflict: conflictFor(truck.id),
    }
  })
}

export function trailerOptions(
  trailers: Trailer[],
  conflictFor: (id: string) => Booking | undefined
): VehicleOption[] {
  return trailers.map((trailer) => ({
    id: trailer.id,
    name: trailer.name,
    site: trailer.site,
    image: trailerImage,
    note: trailer.capacity ? `${trailer.capacity} bateaux` : "",
    conflict: conflictFor(trailer.id),
  }))
}

function busyLabel(conflict: Booking) {
  return conflict.kind === "immobilisé"
    ? conflict.title
    : `Pris : ${conflict.place}`
}

/** Un site prend autant de colonnes que de véhicules : les petits se rangent côte à côte. */
function groupSpan(count: number, wide: boolean) {
  if (count === 1) return ""
  if (count === 2) return "col-span-2"
  return cn(
    "col-span-full",
    wide && count === 3 && "lg:col-span-3",
    wide && count === 4 && "lg:col-span-4",
    wide && count === 5 && "lg:col-span-5"
  )
}

/** Choix de véhicules en petites cartes, rangées par site ; ceux déjà pris sont grisés. */
export function VehiclePicker({
  label,
  name,
  options,
  value,
  onChange,
  max = Infinity,
  focusName,
  describedBy,
  wide = false,
}: {
  label: string
  name: string
  options: VehicleOption[]
  value: string[]
  onChange: (ids: string[]) => void
  /** Au-delà, le dernier choix remplace le plus ancien. */
  max?: number
  /** data-field posé sur le premier choix, pour y renvoyer le focus. */
  focusName?: string
  describedBy?: string
  /** Six cartes par ligne sur grand écran au lieu de trois. */
  wide?: boolean
}) {
  const groups = sites
    .map((site) => ({
      site,
      items: options
        .filter((option) => option.site === site)
        .sort(
          (a, b) => Number(Boolean(a.conflict)) - Number(Boolean(b.conflict))
        ),
    }))
    .filter(({ items }) => items.length > 0)
  const firstFree = groups
    .flatMap(({ items }) => items)
    .find(({ conflict }) => !conflict)

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      className={cn(
        "grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-3",
        wide && "lg:grid-cols-6"
      )}
    >
      {groups.map(({ site, items }) => (
        <div
          key={site}
          role="group"
          aria-label={site}
          className={cn(
            "grid min-w-0 grid-cols-subgrid content-start",
            groupSpan(items.length, wide)
          )}
        >
          <p className="col-span-full mb-2 flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground">
            <MapPin aria-hidden className="size-3.5" />
            {site}
          </p>
          <div className="col-span-full grid grid-cols-subgrid gap-y-2.5">
            {items.map(({ id, name: title, image, note, away, conflict }) => {
              const checked = value.includes(id)
              return (
                <label
                  key={id}
                  className={cn(
                    "group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card transition-[border-color,box-shadow,translate] duration-200 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 motion-safe:hover:-translate-y-0.5",
                    checked
                      ? "border-primary shadow-[0_0_0_1px_var(--primary)]"
                      : "hover:border-foreground/25",
                    conflict &&
                      "cursor-not-allowed bg-muted/40 motion-safe:hover:translate-y-0"
                  )}
                >
                  <input
                    type="checkbox"
                    name={name}
                    value={id}
                    data-field={id === firstFree?.id ? focusName : undefined}
                    checked={checked}
                    disabled={Boolean(conflict)}
                    onChange={() =>
                      onChange(
                        checked
                          ? value.filter((other) => other !== id)
                          : [...value, id].slice(-max)
                      )
                    }
                    className="sr-only"
                  />
                  <span className="relative flex h-16 items-end justify-center bg-stage px-3">
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-3 bg-road"
                    />
                    <Image
                      src={image.src}
                      alt=""
                      width={image.width}
                      height={image.height}
                      sizes="120px"
                      className={cn(
                        "relative h-auto max-h-14 w-auto max-w-28 pb-1 transition-transform duration-300",
                        checked && "motion-safe:-translate-y-0.5",
                        conflict && "opacity-45 grayscale"
                      )}
                    />
                    {checked && (
                      <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground motion-safe:animate-pop">
                        <Check aria-hidden className="size-3.5" />
                      </span>
                    )}
                  </span>
                  <span className="px-3 py-2">
                    <span className="block truncate text-sm font-bold">
                      {title}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-xs",
                        conflict ? "text-status-alert" : "text-muted-foreground"
                      )}
                    >
                      {(conflict ? busyLabel(conflict) : note) || "\u00a0"}
                    </span>
                    {away && !conflict && (
                      <span className="block truncate text-xs text-status-service">
                        Actuellement à {away}
                      </span>
                    )}
                  </span>
                </label>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
