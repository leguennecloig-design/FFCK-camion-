"use client"

import { MapPin, Plus } from "lucide-react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { FormDialog } from "@/components/form-dialog"
import { SiteFilter } from "@/components/form-fields"
import { LicensePlate } from "@/components/license-plate"
import { PageTitle } from "@/components/page-title"
import { useReservations } from "@/components/reservations-provider"
import { ToneBadge } from "@/components/status-badge"
import { Tilt } from "@/components/tilt"
import { TruckCard } from "@/components/truck-card"
import { AddTruckDialog } from "@/components/truck-form-dialog"
import { TruckStage } from "@/components/truck-stage"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatDate } from "@/lib/format"
import { findConflict, getBookings } from "@/lib/reservations"
import { trailerImage, type Trailer } from "@/lib/trailers"
import { sites, type Site } from "@/lib/trucks"

function AddTrailerDialog() {
  const { addTrailer } = useTrucks()
  return (
    <FormDialog
      title="Ajouter une remorque"
      submitLabel="Ajouter la remorque"
      trigger={
        <Button className="h-10 px-3.5">
          <Plus
            aria-hidden
            className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
          />
          Ajouter une remorque
        </Button>
      }
      fields={[
        {
          name: "name",
          label: "Nom de la remorque",
          required: "Donne un nom à la remorque.",
          wide: true,
        },
        { name: "site", label: "Site", type: "select", options: sites },
        { name: "plate", label: "Plaque (facultatif)" },
        {
          name: "capacity",
          label: "Nombre de bateaux (facultatif)",
          type: "number",
        },
        { name: "referent", label: "Référent (facultatif)" },
      ]}
      onSubmit={({ text, number }) =>
        addTrailer({
          name: text("name"),
          site: text("site") as Site,
          plate: text("plate").toUpperCase() || null,
          capacity: number("capacity"),
          referent: text("referent") || null,
        })
      }
    />
  )
}

function TrailerCard({ trailer }: { trailer: Trailer }) {
  const { trucks } = useTrucks()
  const { reservations } = useReservations()
  const today = useToday()
  const current =
    today &&
    findConflict(
      getBookings(trucks, reservations, today),
      "trailerId",
      trailer.id,
      today,
      today
    )

  return (
    <Tilt className="h-full rounded-xl">
      <article className="h-full overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] duration-300 hover:border-primary hover:shadow-[0_18px_40px_-24px_rgb(16_32_64/0.45)]">
        <TruckStage
          image={trailerImage}
          moving={Boolean(current)}
          className="h-52 px-10"
          sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
        />
        <div className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg leading-snug font-bold tracking-tight">
                {trailer.name}
              </h2>
              <p className="truncate text-sm text-muted-foreground">
                Remorque à bateaux
              </p>
            </div>
            {current ? (
              <ToneBadge tone="blue">Sortie</ToneBadge>
            ) : (
              <ToneBadge tone="green">Disponible</ToneBadge>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            {trailer.plate ? (
              <LicensePlate value={trailer.plate} />
            ) : (
              <span className="text-sm text-muted-foreground">
                Plaque à renseigner
              </span>
            )}
            {trailer.capacity ? (
              <p className="text-2xl leading-none font-bold tracking-tight whitespace-nowrap tabular-nums">
                {trailer.capacity}
                <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">
                  bateaux
                </span>
              </p>
            ) : (
              <span className="text-sm text-muted-foreground">
                Capacité à renseigner
              </span>
            )}
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin aria-hidden className="size-4 shrink-0" />
            <span className="truncate">
              {current
                ? `${current.place} jusqu’au ${formatDate(current.to)}`
                : trailer.site}
              {trailer.referent && `, ${trailer.referent}`}
            </span>
          </p>
        </div>
      </article>
    </Tilt>
  )
}

export function TruckList() {
  const { trucks, trailers } = useTrucks()
  const [tab, setTab] = React.useState("camions")
  const [site, setSite] = React.useState<Site | null>(null)
  const inSite = (item: { site: Site }) => !site || item.site === site

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Camions</PageTitle>
        {tab === "camions" ? <AddTruckDialog /> : <AddTrailerDialog />}
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mt-6 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AppTabsList>
            <AppTabsTrigger value="camions">
              Camions ({trucks.length})
            </AppTabsTrigger>
            <AppTabsTrigger value="remorques">
              Remorques ({trailers.length})
            </AppTabsTrigger>
          </AppTabsList>
          <SiteFilter value={site} onChange={setSite} />
        </div>
        <TabsContent value="camions">
          <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
            {trucks.filter(inSite).map((truck) => (
              <li key={truck.id}>
                <TruckCard truck={truck} />
              </li>
            ))}
          </ul>
          {!trucks.some(inSite) && (
            <p className="py-6 text-muted-foreground">
              Aucun camion sur ce site.
            </p>
          )}
        </TabsContent>
        <TabsContent value="remorques">
          <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
            {trailers.filter(inSite).map((trailer) => (
              <li key={trailer.id}>
                <TrailerCard trailer={trailer} />
              </li>
            ))}
          </ul>
          {!trailers.some(inSite) && (
            <p className="py-6 text-muted-foreground">
              Aucune remorque sur ce site.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}
