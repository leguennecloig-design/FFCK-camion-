import Link from "next/link"

import { LicensePlate } from "@/components/license-plate"
import { TruckStatusBadge } from "@/components/status-badge"
import { TruckStage } from "@/components/truck-stage"
import { formatDate, formatKm } from "@/lib/format"
import { truckModels, type Truck } from "@/lib/trucks"

export function TruckCard({ truck }: { truck: Truck }) {
  const current = truck.trips.find((trip) => trip.endKm === null)

  return (
    <Link
      href={`/camions/${truck.id}`}
      className="block overflow-hidden rounded-xl border bg-card transition-colors outline-none hover:border-primary focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <TruckStage
        model={truck.model}
        sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
      />
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg leading-snug font-bold tracking-tight">
              {truck.name}
            </h2>
            <p className="truncate text-sm text-muted-foreground">
              {truckModels[truck.model].label}
              {truck.seats !== null && `, ${truck.seats} places`}
            </p>
          </div>
          <TruckStatusBadge status={truck.status} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <LicensePlate value={truck.plate} />
          <p className="text-2xl leading-none font-bold tracking-tight whitespace-nowrap tabular-nums">
            {formatKm(truck.mileage)}
            <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">
              km
            </span>
          </p>
        </div>
        <div className="mt-4 border-t pt-3.5 text-sm">
          <p className="truncate font-semibold">
            {current
              ? `${current.action} à ${current.place}`
              : (truck.position ?? "Position pas encore connue")}
          </p>
          <p className="mt-0.5 truncate text-muted-foreground">
            {current
              ? `${current.driver}, retour le ${formatDate(current.to)}`
              : "Dernière position"}
          </p>
        </div>
      </div>
    </Link>
  )
}
