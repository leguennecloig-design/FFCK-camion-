"use client"

import { Plus } from "lucide-react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { FormDialog } from "@/components/form-dialog"
import { SiteFilter } from "@/components/form-fields"
import { PageTitle } from "@/components/page-title"
import { useReservations } from "@/components/reservations-provider"
import { ToneBadge } from "@/components/status-badge"
import { TruckCard } from "@/components/truck-card"
import { AddTruckDialog } from "@/components/truck-form-dialog"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatDate } from "@/lib/format"
import type { Trailer } from "@/lib/trailers"
import { sites, type Site } from "@/lib/trucks"

function AddTrailerDialog() {
  const { addTrailer } = useTrucks()
  return (
    <FormDialog
      title="Ajouter une remorque"
      submitLabel="Ajouter la remorque"
      trigger={
        <Button className="h-10 px-3.5">
          <Plus aria-hidden />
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

function TrailerTable({ trailers }: { trailers: Trailer[] }) {
  const { reservations } = useReservations()
  const today = useToday()

  return (
    <Table className="mt-2 text-[0.9375rem] [&_td]:py-3.5 [&_td:first-child]:pl-0 [&_th:first-child]:pl-0">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Remorque</TableHead>
          <TableHead>Site</TableHead>
          <TableHead>Bateaux</TableHead>
          <TableHead>Référent</TableHead>
          <TableHead>Aujourd’hui</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {trailers.map((trailer) => {
          const current =
            today &&
            reservations.find(
              (item) =>
                item.trailerId === trailer.id &&
                item.status === "acceptée" &&
                item.from <= today &&
                item.to >= today
            )
          return (
            <TableRow key={trailer.id}>
              <TableCell className="font-semibold">
                {trailer.name}
                <span className="block text-sm font-normal text-muted-foreground">
                  {trailer.plate ?? "Plaque à renseigner"}
                </span>
              </TableCell>
              <TableCell>{trailer.site}</TableCell>
              <TableCell className="tabular-nums">
                {trailer.capacity ?? "À renseigner"}
              </TableCell>
              <TableCell>{trailer.referent ?? "À renseigner"}</TableCell>
              <TableCell>
                {current ? (
                  <ToneBadge tone="blue">
                    Prise jusqu’au {formatDate(current.to)}
                  </ToneBadge>
                ) : (
                  <ToneBadge tone="green">Disponible</ToneBadge>
                )}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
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
          <TrailerTable trailers={trailers.filter(inSite)} />
        </TabsContent>
      </Tabs>
    </>
  )
}
