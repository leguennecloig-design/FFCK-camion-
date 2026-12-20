import { MapPin } from "lucide-react"
import Link from "next/link"

import { LicensePlate } from "@/components/license-plate"
import { TruckStatusBadge } from "@/components/status-badge"
import { Tilt } from "@/components/tilt"
import { TruckStage } from "@/components/truck-stage"
import { formatKm } from "@/lib/format"
import { truckModels, type Truck } from "@/lib/trucks"

export function TruckCard({ truck }: { truck: Truck }) {
  const current = truck.trips.find((trip) => trip.endKm === null)

  return (
    <Tilt className="rounded-xl">
      <Link
        href={`/camions/${truck.id}`}
        className="block overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] duration-300 outline-none hover:border-primary hover:shadow-[0_18px_40px_-24px_rgb(16_32_64/0.45)] focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <TruckStage
          model={truck.model}
          moving={Boolean(current)}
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
          <p className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin aria-hidden className="size-4 shrink-0" />
            <span className="truncate">
              {current
                ? `${current.place}, ${current.driver}`
                : (truck.position ?? "Position pas encore connue")}
            </span>
          </p>
        </div>
      </Link>
    </Tilt>
  )
}
