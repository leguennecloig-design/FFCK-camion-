import { ChevronDown } from "lucide-react"
import * as React from "react"

import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"

import { sites, type Site } from "@/lib/trucks"

const controlClass =
  "w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:opacity-50 md:text-sm"

export function Select({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <span className={cn("relative block", className)}>
      <select
        className={cn(
          controlClass,
          "h-10 cursor-pointer appearance-none truncate pr-9"
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-3 right-2.5 size-4 text-muted-foreground"
      />
    </span>
  )
}

export function Textarea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      rows={3}
      className={cn(controlClass, "px-3 py-2", className)}
      {...props}
    />
  )
}

type ControlProps = {
  id: string
  name: string
  "aria-invalid"?: true
  "aria-describedby"?: string
}

/** Libellé, champ et message d'erreur reliés entre eux. */
export function FormField({
  name,
  label,
  error,
  className,
  children,
}: {
  name: string
  label: string
  error?: string
  className?: string
  children: (props: ControlProps) => React.ReactNode
}) {
  const id = React.useId()
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="text-[0.8125rem] text-status-alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function InputField({
  name,
  label,
  error,
  ...props
}: { name: string; label: string; error?: string } & React.ComponentProps<
  typeof Input
>) {
  return (
    <FormField name={name} label={label} error={error}>
      {(control) => <Input className="h-10" {...control} {...props} />}
    </FormField>
  )
}

export function SiteFilter({
  value,
  onChange,
}: {
  value: Site | null
  onChange: (site: Site | null) => void
}) {
  return (
    <Select
      aria-label="Filtrer par site"
      className="w-48"
      value={value ?? ""}
      onChange={(event) => onChange((event.target.value as Site) || null)}
    >
      <option value="">Tous les sites</option>
      {sites.map((site) => (
        <option key={site}>{site}</option>
      ))}
    </Select>
  )
}
