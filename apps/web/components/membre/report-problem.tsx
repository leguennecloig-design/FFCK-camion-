"use client"

import { Camera, Check, TriangleAlert } from "lucide-react"
import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"

import { FormField, Textarea } from "@/components/form-fields"
import { BigButton } from "@/components/membre/big-button"
import { DriverNameField } from "@/components/membre/driver-name-field"
import { ChoiceChips } from "@/components/membre/request-form"
import { useTrucks } from "@/components/trucks-provider"
import { saveDriverName } from "@/hooks/use-member"
import { useToday } from "@/hooks/use-today"
import type { Truck } from "@/lib/trucks"

const problemKinds = ["Choc", "Voyant allumé", "Pneu", "Propreté", "Autre"]

/** Choix d'un problème : type, description et photo prise avec le téléphone. */
function ProblemFields({
  error,
  onInput,
}: {
  error?: string
  onInput: () => void
}) {
  const [kind, setKind] = React.useState(problemKinds[0]!)
  const [photo, setPhoto] = React.useState<string | null>(null)

  return (
    <div className="grid gap-4 motion-safe:animate-fade-up">
      <input type="hidden" name="kind" value={kind} />
      <ChoiceChips
        label="Type de problème"
        options={problemKinds}
        value={kind}
        onChange={setKind}
      />
      <FormField name="description" label="Ce qui s’est passé" error={error}>
        {(control) => (
          <Textarea
            {...control}
            data-field="description"
            className="text-base"
            onChange={onInput}
          />
        )}
      </FormField>
      <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu local de la photo
          <img
            src={photo}
            alt="Photo jointe"
            className="size-14 rounded-lg object-cover"
          />
        ) : (
          <span className="flex size-10 items-center justify-center rounded-full bg-stage text-primary">
            <Camera aria-hidden className="size-5" />
          </span>
        )}
        <span className="text-[0.9375rem] font-medium">
          {photo ? "Changer la photo" : "Prendre une photo"}
        </span>
        <input
          type="file"
          name="photo"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            setPhoto(file ? URL.createObjectURL(file) : null)
          }}
        />
      </label>
    </div>
  )
}

/**
 * Signalement possible à tout moment. Il s'ouvre par-dessus la page :
 * le trajet en cours et ce qui est déjà saisi ne bougent pas.
 */
export function ReportProblem({
  truck,
  name,
  onNameChange,
}: {
  truck: Truck
  name: string
  onNameChange: (name: string) => void
}) {
  const today = useToday()!
  const { updateTruck } = useTrucks()
  const [open, setOpen] = React.useState(false)
  const [sent, setSent] = React.useState(false)
  const [askName, setAskName] = React.useState(false)
  const [errors, setErrors] = React.useState<{
    description?: string
    name?: string
  }>({})

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) {
          setErrors({})
          setSent(false)
          setAskName(!name.trim())
        }
      }}
    >
      <DialogTrigger
        render={
          <BigButton
            type="button"
            variant="outline"
            className="h-12 gap-2.5 text-[0.9375rem]"
          />
        }
      >
        <TriangleAlert aria-hidden className="size-5 text-status-alert" />
        Signaler un problème technique
      </DialogTrigger>
      <p
        role="status"
        className="flex items-center gap-2 rounded-xl bg-status-available-soft px-4 py-3 text-[0.9375rem] font-medium text-status-available empty:hidden"
      >
        {sent && <Check aria-hidden className="size-5 shrink-0" />}
        {sent && "Problème technique signalé."}
      </p>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-5 text-base sm:max-w-md">
        <DialogTitle className="pr-8 text-xl font-bold tracking-tight">
          Signaler un problème technique
        </DialogTitle>
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            // Ouvert depuis le retour : ne doit pas valider le retour en même temps.
            event.stopPropagation()
            const form = event.currentTarget
            const data = new FormData(form)
            const description = String(data.get("description") ?? "").trim()
            const author = name.trim()
            const next: typeof errors = {}
            if (!description) next.description = "Explique en quelques mots."
            if (!author) next.name = "Indique ton nom."
            setErrors(next)
            const first = (["description", "name"] as const).find(
              (field) => next[field]
            )
            if (first) {
              if (first === "name") setAskName(true)
              form
                .querySelector<HTMLElement>(`[data-field="${first}"]`)
                ?.focus()
              return
            }
            const photo = data.get("photo")
            updateTruck(truck.id, {
              issues: [
                {
                  date: today,
                  description: `${data.get("kind")} : ${description}`,
                  author,
                  status: "ouvert",
                  photo:
                    photo instanceof File && photo.size > 0
                      ? URL.createObjectURL(photo)
                      : null,
                },
                ...truck.issues,
              ],
            })
            saveDriverName(author)
            setSent(true)
            setOpen(false)
          }}
        >
          <ProblemFields
            error={errors.description}
            onInput={() =>
              setErrors((current) => ({ ...current, description: undefined }))
            }
          />
          {askName ? (
            <DriverNameField
              value={name}
              error={errors.name}
              onChange={(value) => {
                onNameChange(value)
                setErrors((current) => ({ ...current, name: undefined }))
              }}
            />
          ) : (
            <p className="flex items-center justify-between gap-3 text-[0.9375rem]">
              <span>
                Signalé par <span className="font-semibold">{name}</span>
              </span>
              <button
                type="button"
                onClick={() => setAskName(true)}
                className="h-11 rounded-sm px-2 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Changer
              </button>
            </p>
          )}
          <BigButton type="submit">Envoyer le signalement</BigButton>
        </form>
      </DialogContent>
    </Dialog>
  )
}
