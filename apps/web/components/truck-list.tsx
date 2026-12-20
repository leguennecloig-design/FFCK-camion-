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
import { PageTitle } from "@/components/page-title"
import { useReservations } from "@/components/reservations-provider"
import { ToneBadge } from "@/components/status-badge"
import { TruckCard } from "@/components/truck-card"
import { AddTruckDialog } from "@/components/truck-form-dialog"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { formatDate } from "@/lib/format"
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

function TrailerTable() {
  const { trailers } = useTrucks()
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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Camions</PageTitle>
        {tab === "camions" ? <AddTruckDialog /> : <AddTrailerDialog />}
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mt-6 gap-4">
        <AppTabsList>
          <AppTabsTrigger value="camions">
            Camions ({trucks.length})
          </AppTabsTrigger>
          <AppTabsTrigger value="remorques">
            Remorques ({trailers.length})
          </AppTabsTrigger>
        </AppTabsList>
        <TabsContent value="camions" className="grid gap-9 pt-2">
          {sites.map((site) => {
            const here = trucks.filter((truck) => truck.site === site)
            if (here.length === 0) return null
            return (
              <section key={site}>
                <h2 className="text-lg font-bold tracking-tight">{site}</h2>
                <ul className="mt-3 grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
                  {here.map((truck) => (
                    <li key={truck.id}>
                      <TruckCard truck={truck} />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </TabsContent>
        <TabsContent value="remorques">
          <TrailerTable />
        </TabsContent>
      </Tabs>
    </>
  )
}
