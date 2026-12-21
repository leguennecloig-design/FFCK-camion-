"use client"

import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"

import { FormField, Select, Textarea } from "@/components/form-fields"

export type FormDialogField = {
  name: string
  label: string
  type?: "text" | "number" | "date" | "file" | "textarea" | "select"
  options?: readonly string[]
  accept?: string
  defaultValue?: string
  /** Message affiché si le champ est vide. */
  required?: string
  wide?: boolean
}

export type FormDialogValues = {
  text: (name: string) => string
  number: (name: string) => number | null
  file: (name: string) => File | null
}

/** Fenêtre avec un petit formulaire décrit par une liste de champs. */
export function FormDialog({
  trigger,
  title,
  description,
  submitLabel,
  fields,
  validate,
  onSubmit,
  children,
}: {
  trigger: React.ReactElement
  title: string
  description?: string
  submitLabel: string
  fields: FormDialogField[]
  validate?: (values: FormDialogValues) => Record<string, string>
  onSubmit: (values: FormDialogValues) => void
  /** Champ sur mesure placé en premier ; ses erreurs viennent de validate. */
  children?: false | ((errors: Record<string, string>) => React.ReactNode)
}) {
  const [open, setOpen] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name) ?? "").trim()
    const values: FormDialogValues = {
      text,
      number: (name) => {
        const value = text(name).replace(/\s/g, "")
        return value ? Number(value) : null
      },
      file: (name) => {
        const value = data.get(name)
        return value instanceof File && value.size > 0 ? value : null
      },
    }

    const next: Record<string, string> = {}
    for (const { name, type, required } of fields) {
      const empty = type === "file" ? !values.file(name) : !text(name)
      if (required && empty) next[name] = required
      else if (type === "number" && !/^[\d\s]{0,9}$/.test(text(name)))
        next[name] = "Indique un nombre en chiffres."
    }
    const result = { ...validate?.(values), ...next }
    setErrors(result)

    const names = fields.map(({ name }) => name)
    const invalid =
      Object.keys(result).find((name) => !names.includes(name)) ??
      names.find((name) => result[name])
    if (invalid) {
      form.querySelector<HTMLElement>(`[name="${invalid}"]`)?.focus()
      return
    }
    onSubmit(values)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        setErrors({})
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          noValidate
          onSubmit={handleSubmit}
          className="grid gap-5 sm:grid-cols-2"
        >
          {children && children(errors)}
          {fields.map(
            ({ name, label, type = "text", options, accept, ...field }) => (
              <FormField
                key={name}
                name={name}
                label={label}
                error={errors[name]}
                className={field.wide ? "sm:col-span-2" : undefined}
              >
                {(control) => {
                  const props = {
                    ...control,
                    defaultValue: field.defaultValue,
                    onChange: () =>
                      setErrors((current) => ({ ...current, [name]: "" })),
                  }
                  if (type === "textarea") return <Textarea {...props} />
                  if (type === "select")
                    return (
                      <Select {...props}>
                        {options?.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </Select>
                    )
                  return (
                    <Input
                      {...props}
                      type={type === "number" ? "text" : type}
                      inputMode={type === "number" ? "numeric" : undefined}
                      accept={accept}
                      autoComplete="off"
                      className={type === "file" ? "h-10 py-2" : "h-10"}
                    />
                  )
                }}
              </FormField>
            )
          )}
          <DialogFooter className="-mx-6 -mb-6 px-6 sm:col-span-2">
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
      </DialogContent>
    </Dialog>
  )
}
