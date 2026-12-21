"use client"

import { LogOut } from "lucide-react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"

import { InputField } from "@/components/form-fields"
import type { Person } from "@/hooks/use-access"
import { forgetMember, saveMember } from "@/hooks/use-member"
import { profiles } from "@/lib/access"
import { isEmail, normalizeEmail } from "@/lib/member"

type Field = "name" | "email"

/** Demandé une seule fois par appareil : pas de compte, pas de mot de passe. */
export function MemberForm({
  member,
  onDone,
}: {
  /** La personne déjà enregistrée, quand on vient corriger ou changer. */
  member: Person | null
  onDone?: () => void
}) {
  const [errors, setErrors] = React.useState<Partial<Record<Field, string>>>({})
  const clear = (field: Field) =>
    setErrors((current) => ({ ...current, [field]: undefined }))

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
        {member ? "Mon compte" : "Qui es-tu ?"}
      </h1>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">
        {member
          ? profiles[member.profile].label
          : "À remplir une seule fois sur cet appareil."}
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
          if (!isEmail(email)) next.email = "Vérifie ton adresse e-mail."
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
          onDone?.()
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
          <div className="grid gap-2">
            <Button
              type="button"
              variant="ghost"
              className="h-11"
              onClick={onDone}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-xl text-[0.9375rem]"
              onClick={() => {
                forgetMember()
                onDone?.()
              }}
            >
              <LogOut aria-hidden />
              Se déconnecter
            </Button>
          </div>
        )}
      </form>
    </>
  )
}
