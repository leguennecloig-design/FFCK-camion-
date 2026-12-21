"use client"

import { Wrench } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { FormDialog } from "@/components/form-dialog"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import type { Truck } from "@/lib/trucks"

export function ImmobilizeDialog({
  truck,
  reason,
}: {
  truck: Truck
  /** Raison proposée d'office. */
  reason?: string
}) {
  const { updateTruck } = useTrucks()
  const today = useToday() ?? undefined

  return (
    <FormDialog
      title={`Immobiliser ${truck.name}`}
      submitLabel="Immobiliser"
      trigger={
        <Button variant="outline" className="h-10 px-3.5">
          <Wrench aria-hidden />
          Immobiliser
        </Button>
      }
      fields={[
        {
          name: "reason",
          label: "Raison (contrôle technique, révision, panne…)",
          defaultValue: reason,
          required: "Indique la raison.",
          wide: true,
        },
        {
          name: "from",
          label: "Du",
          type: "date",
          defaultValue: today,
          required: "Indique le début.",
        },
        {
          name: "to",
          label: "Au",
          type: "date",
          required: "Indique la fin prévue.",
        },
      ]}
      validate={({ text }): Record<string, string> =>
        text("to") < text("from")
          ? { to: "La fin doit être après le début." }
          : {}
      }
      onSubmit={({ text }) => {
        const downtime = {
          from: text("from"),
          to: text("to"),
          reason: text("reason"),
        }
        const now = today && downtime.from <= today && downtime.to >= today
        updateTruck(truck.id, {
          downtimes: [...truck.downtimes, downtime].sort((a, b) =>
            a.from.localeCompare(b.from)
          ),
          // Un camion dehors reste « pris » tant qu'il n'est pas rendu.
          ...(now &&
            truck.status === "disponible" && { status: "maintenance" }),
        })
      }}
    />
  )
}
