"use client"

import * as React from "react"

import { Button } from "@workspace/ui/components/button"

import { InputField } from "@/components/form-fields"
import { saveMember } from "@/hooks/use-member"
import { normalizeEmail, type Member } from "@/lib/member"

type Field = "name" | "email"

/** Demandé une seule fois par téléphone : pas de compte, pas de mot de passe. */
export function MemberForm({
  member,
  onDone,
}: {
  /** La personne déjà enregistrée, quand on vient corriger ou changer. */
  member: Member | null
  onDone: () => void
}) {
  const [errors, setErrors] = React.useState<Partial<Record<Field, string>>>({})
  const clear = (field: Field) =>
    setErrors((current) => ({ ...current, [field]: undefined }))

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
        Qui es-tu ?
      </h1>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">
        {member
          ? "L’e-mail sert à retrouver tes demandes."
          : "À remplir une seule fois sur ce téléphone."}
      </p>
      <form
        noValidate
        className="mt-6 grid gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const data = new FormData(form)
          const name = String(data.get("name") ?? "").trim()
          const email = normalizeEmail(String(data.get("email") ?? ""))
          const next: typeof errors = {}
          if (!name) next.name = "Indique ton nom."
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            next.email = "Vérifie ton adresse e-mail."
          setErrors(next)
          const first = (["name", "email"] as const).find((f) => next[f])
          if (first) {
            form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
            return
          }
          saveMember({
            name,
            email,
            team: member?.email === email ? member.team : undefined,
          })
          onDone()
        }}
      >
        <InputField
          name="name"
          label="Prénom et nom"
          error={errors.name}
          defaultValue={member?.name}
          autoComplete="name"
          className="h-12 text-base"
          onChange={() => clear("name")}
        />
        <InputField
          name="email"
          label="E-mail"
          type="email"
          error={errors.email}
          defaultValue={member?.email}
          autoComplete="email"
          autoCapitalize="none"
          className="h-12 text-base"
          onChange={() => clear("email")}
        />
        <Button
          type="submit"
          className="mt-2 h-13 w-full rounded-xl text-base font-semibold"
        >
          {member ? "Enregistrer" : "Continuer"}
        </Button>
        {member && (
          <Button
            type="button"
            variant="ghost"
            className="h-11"
            onClick={onDone}
          >
            Annuler
          </Button>
        )}
      </form>
    </>
  )
}
