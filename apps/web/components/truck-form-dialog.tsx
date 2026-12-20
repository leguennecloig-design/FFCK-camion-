"use client"

import { Pencil, Plus } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"

import { Disclosure } from "@/components/disclosure"
import { FormField, InputField, Select } from "@/components/form-fields"
import { useTrucks } from "@/components/trucks-provider"
import {
  sites,
  truckModels,
  type Site,
  type Truck,
  type TruckModel,
  type TruckValues,
} from "@/lib/trucks"

type FieldName = "name" | "plate" | "mileage" | "seats" | "nextServiceKm"
type Errors = Partial<Record<FieldName, string>>

/** Accepte « aa123aa » ou « AA 123 AA » et renvoie « AA-123-AA ». */
function normalizePlate(value: string) {
  const match = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .match(/^([A-Z]{2})(\d{3})([A-Z]{2})$/)
  return match ? match.slice(1).join("-") : null
}

function ModelPicker({ defaultValue }: { defaultValue: TruckModel }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm leading-none font-medium">Modèle</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(truckModels).map(([value, { label, image }]) => (
          <label
            key={value}
            className="cursor-pointer rounded-lg border p-2 pb-2.5 text-center transition-colors hover:border-foreground/30 has-checked:border-primary has-checked:bg-status-taken-soft has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="model"
              value={value}
              defaultChecked={value === defaultValue}
              className="sr-only"
            />
            <Image
              src={image}
              alt=""
              width={1418}
              height={631}
              sizes="160px"
              loading="eager"
              className="h-auto w-full"
            />
            <span className="mt-2 block text-[0.8125rem] leading-tight font-medium">
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function TruckForm({
  truck,
  submitLabel,
  onSubmit,
}: {
  truck?: Truck
  submitLabel: string
  onSubmit: (values: TruckValues) => void
}) {
  const { trucks } = useTrucks()
  const [errors, setErrors] = React.useState<Errors>({})

  function clearError(name: FieldName) {
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = (key: string) => String(data.get(key) ?? "").trim()

    const name = text("name")
    const plate = normalizePlate(text("plate"))
    const mileage = text("mileage").replace(/\s/g, "")

    const next: Errors = {}
    if (!name) next.name = "Donne un nom au camion."
    if (!plate) next.plate = "Format attendu : AA-123-AA."
    else if (
      trucks.some((other) => other.plate === plate && other.id !== truck?.id)
    )
      next.plate = "Un camion a déjà cette plaque."
    if (!/^\d{1,7}$/.test(mileage))
      next.mileage = "Indique le kilométrage en chiffres."

    const seats = text("seats")
    if (!/^\d{0,2}$/.test(seats)) next.seats = "Indique un nombre de places."
    const nextServiceKm = text("nextServiceKm").replace(/\s/g, "")
    if (!/^\d{0,7}$/.test(nextServiceKm))
      next.nextServiceKm = "Indique le kilométrage en chiffres."

    setErrors(next)
    const firstInvalid = Object.keys(next)[0]
    if (firstInvalid || !plate) {
      const input = form.querySelector<HTMLInputElement>(
        `[name=${firstInvalid}]`
      )
      const section = input?.closest("details")
      if (section) section.open = true
      input?.focus()
      return
    }

    onSubmit({
      name,
      model: text("model") as TruckModel,
      plate,
      mileage: Number(mileage),
      site: text("site") as Site,
      seats: seats ? Number(seats) : null,
      referent: text("referent") || null,
      tollBadge: text("tollBadge") || null,
      inspectionDue: text("inspectionDue") || null,
      pollutionDue: text("pollutionDue") || null,
      nextServiceKm: nextServiceKm ? Number(nextServiceKm) : null,
      nextServiceDate: text("nextServiceDate") || null,
      insuranceDue: text("insuranceDue") || null,
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      <ModelPicker defaultValue={truck?.model ?? "master"} />
      <InputField
        name="name"
        defaultValue={truck?.name}
        label="Nom du camion"
        autoComplete="off"
        error={errors.name}
        onChange={() => clearError("name")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <InputField
          name="plate"
          defaultValue={truck?.plate}
          label="Plaque"
          placeholder="AA-123-AA"
          autoComplete="off"
          autoCapitalize="characters"
          error={errors.plate}
          onChange={() => clearError("plate")}
        />
        <InputField
          name="mileage"
          defaultValue={truck?.mileage}
          label="Kilométrage"
          inputMode="numeric"
          autoComplete="off"
          error={errors.mileage}
          onChange={() => clearError("mileage")}
        />
        <FormField name="site" label="Site">
          {(control) => (
            <Select {...control} defaultValue={truck?.site}>
              {sites.map((site) => (
                <option key={site}>{site}</option>
              ))}
            </Select>
          )}
        </FormField>
      </div>
      <Disclosure label="Plus d’options" className="-my-2">
        <div className="grid gap-5 py-3 sm:grid-cols-2">
          <InputField
            name="seats"
            defaultValue={truck?.seats ?? undefined}
            label="Nombre de places"
            inputMode="numeric"
            autoComplete="off"
            error={errors.seats}
            onChange={() => clearError("seats")}
          />
          <InputField
            name="referent"
            defaultValue={truck?.referent ?? undefined}
            label="Référent"
            autoComplete="off"
          />
          <InputField
            name="tollBadge"
            defaultValue={truck?.tollBadge ?? undefined}
            label="Badge télépéage"
            autoComplete="off"
          />
          <InputField
            name="inspectionDue"
            defaultValue={truck?.inspectionDue ?? undefined}
            label="Prochain contrôle technique"
            type="date"
          />
          <InputField
            name="pollutionDue"
            defaultValue={truck?.pollutionDue ?? undefined}
            label="Prochain contrôle antipollution"
            type="date"
          />
          <InputField
            name="nextServiceKm"
            defaultValue={truck?.nextServiceKm ?? undefined}
            label="Prochaine révision (km)"
            inputMode="numeric"
            autoComplete="off"
            error={errors.nextServiceKm}
            onChange={() => clearError("nextServiceKm")}
          />
          <InputField
            name="nextServiceDate"
            defaultValue={truck?.nextServiceDate ?? undefined}
            label="Prochaine révision (date)"
            type="date"
          />
          <InputField
            name="insuranceDue"
            defaultValue={truck?.insuranceDue ?? undefined}
            label="Fin d’assurance"
            type="date"
          />
        </div>
      </Disclosure>
      <DialogFooter className="-mx-6 -mb-6 px-6">
        <DialogClose
          render={<Button variant="outline" className="h-10 px-4" />}
        >
          Annuler
        </DialogClose>
        <Button type="submit" className="h-10 px-4">
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}

function TruckFormDialog({
  title,
  trigger,
  children,
  open,
  onOpenChange,
}: {
  title: string
  trigger: React.ReactNode
  children: React.ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger}
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            {title}
          </DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export function AddTruckDialog() {
  const router = useRouter()
  const { addTruck } = useTrucks()
  const [open, setOpen] = React.useState(false)

  return (
    <TruckFormDialog
      title="Ajouter un camion"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <DialogTrigger render={<Button className="h-10 px-3.5" />}>
          <Plus
            aria-hidden
            className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
          />
          Ajouter un camion
        </DialogTrigger>
      }
    >
      <TruckForm
        submitLabel="Ajouter le camion"
        onSubmit={(values) => {
          const truck = addTruck(values)
          setOpen(false)
          router.push(`/camions/${truck.id}`)
        }}
      />
    </TruckFormDialog>
  )
}

export function EditTruckDialog({ truck }: { truck: Truck }) {
  const { updateTruck } = useTrucks()
  const [open, setOpen] = React.useState(false)

  return (
    <TruckFormDialog
      title={`Modifier ${truck.name}`}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <DialogTrigger
          render={<Button variant="outline" className="h-10 px-3.5" />}
        >
          <Pencil aria-hidden />
          Modifier
        </DialogTrigger>
      }
    >
      <TruckForm
        truck={truck}
        submitLabel="Enregistrer"
        onSubmit={(values) => {
          updateTruck(truck.id, values)
          setOpen(false)
        }}
      />
    </TruckFormDialog>
  )
}
