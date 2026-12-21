"use client"

import { Plus } from "lucide-react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"

import { FormDialog } from "@/components/form-dialog"
import { useTrucks } from "@/components/trucks-provider"
import { truckOptions, VehiclePicker } from "@/components/vehicle-picker"
import { useToday } from "@/hooks/use-today"
import type { Truck } from "@/lib/trucks"

/** Signalement saisi par l'admin. Sans camion donné, il le choisit d'abord. */
export function ReportIssueDialog({ truck }: { truck?: Truck }) {
  const { trucks, updateTruck } = useTrucks()
  const today = useToday()
  const [truckId, setTruckId] = React.useState("")
  const target = truck ?? trucks.find(({ id }) => id === truckId)

  return (
    <FormDialog
      title="Signaler un problème technique"
      submitLabel="Signaler"
      trigger={
        <Button className="h-10 gap-1.5 px-4" onClick={() => setTruckId("")}>
          <Plus
            aria-hidden
            className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
          />
          Signaler un problème technique
        </Button>
      }
      fields={[
        {
          name: "description",
          label: "Description",
          type: "textarea",
          required: "Décris le problème.",
          wide: true,
        },
        {
          name: "author",
          label: "Signalé par",
          required: "Indique qui signale.",
          wide: true,
        },
        {
          name: "photo",
          label: "Photo (facultatif)",
          type: "file",
          accept: "image/*",
          wide: true,
        },
      ]}
      validate={(): Record<string, string> =>
        target ? {} : { truck: "Choisis un camion." }
      }
      onSubmit={({ text, file }) => {
        const photo = file("photo")
        updateTruck(target!.id, {
          issues: [
            {
              date: today!,
              description: text("description"),
              author: text("author"),
              status: "ouvert",
              photo: photo && URL.createObjectURL(photo),
              manual: true,
            },
            ...target!.issues,
          ],
        })
      }}
    >
      {!truck &&
        ((errors) => (
          <div className="grid gap-2 sm:col-span-2">
            <p className="text-sm font-medium">Camion</p>
            <VehiclePicker
              label="Camion"
              name="truck"
              describedBy="issue-truck-error"
              options={truckOptions(trucks)}
              max={1}
              value={truckId ? [truckId] : []}
              onChange={([id]) => setTruckId(id ?? "")}
            />
            <p
              id="issue-truck-error"
              className="text-[0.8125rem] text-status-alert empty:hidden"
            >
              {!truckId && errors.truck}
            </p>
          </div>
        ))}
    </FormDialog>
  )
}
