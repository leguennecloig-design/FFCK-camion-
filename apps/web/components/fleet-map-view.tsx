"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

import { TruckStatusBadge } from "@/components/status-badge"
import { useTrucks } from "@/components/trucks-provider"
import { formatDate } from "@/lib/format"
import { locateTruck, type TruckLocation } from "@/lib/places"

// La carte a besoin du navigateur : elle n'est pas rendue côté serveur.
const FleetMap = dynamic(
  () => import("@/components/fleet-map").then((module) => module.FleetMap),
  {
    ssr: false,
    loading: () => <div className="size-full rounded-xl border bg-stage" />,
  }
)

function LocationRow({
  location: { truck, trip, place },
  selected,
  onSelect,
}: {
  location: TruckLocation
  selected: boolean
  onSelect: () => void
}) {
  return (
    <li
      className={cn(
        "rounded-lg transition-colors",
        selected ? "ring-2 ring-primary ring-inset" : "hover:bg-muted"
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="w-full cursor-pointer rounded-lg p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="truncate font-bold tracking-tight">
            {truck.name}
          </span>
          <TruckStatusBadge status={truck.status} />
        </span>
        <span className="mt-1 block text-[0.9375rem]">
          {trip
            ? `${trip.action} à ${trip.place}`
            : (place ?? "Position pas encore connue")}
        </span>
        {trip && (
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {trip.driver}, retour le {formatDate(trip.to)}
          </span>
        )}
      </button>
      {selected && (
        <Link
          href={`/camions/${truck.id}`}
          className="mx-3 mb-3 inline-block rounded-sm text-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Voir la fiche
        </Link>
      )}
    </li>
  )
}

export function FleetMapView() {
  const { trucks } = useTrucks()
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const mapRef = React.useRef<HTMLDivElement>(null)
  const locations = trucks.map(locateTruck)

  function selectFromList(id: string) {
    setSelectedId(id)
    // Sur téléphone la carte est au-dessus de la liste : on la ramène à l'écran.
    mapRef.current?.scrollIntoView({ block: "nearest" })
  }

  return (
    <div className="mt-7 grid gap-5 lg:h-[calc(100svh-10rem)] lg:min-h-[28rem] lg:grid-cols-[19rem_minmax(0,1fr)]">
      <div className="order-2 flex min-h-0 flex-col lg:order-1">
        <ul className="-mx-3 flex flex-col gap-1 lg:overflow-y-auto lg:px-0">
          {locations.map((location) => (
            <LocationRow
              key={location.truck.id}
              location={location}
              selected={location.truck.id === selectedId}
              onSelect={() => selectFromList(location.truck.id)}
            />
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          Un camion pris est placé sur sa destination, les autres là où ils ont
          été rendus.
        </p>
      </div>
      <div
        ref={mapRef}
        className="order-1 h-[60svh] scroll-m-4 lg:order-2 lg:h-auto"
      >
        <FleetMap
          locations={locations}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>
    </div>
  )
}
