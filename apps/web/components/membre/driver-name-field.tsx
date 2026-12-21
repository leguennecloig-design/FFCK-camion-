import { InputField } from "@/components/form-fields"

/** Tout ce qu'on demande au conducteur sur lui-même. */
export function DriverNameField({
  value,
  error,
  onChange,
}: {
  value: string
  error?: string
  onChange: (value: string) => void
}) {
  return (
    <InputField
      name="driver"
      label="Prénom et nom"
      data-field="name"
      autoComplete="name"
      className="h-12 text-base"
      value={value}
      error={error}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
