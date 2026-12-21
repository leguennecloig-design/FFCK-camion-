"use client"

import { Pencil, Plus, Search, Trash2 } from "lucide-react"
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
import { cn } from "@workspace/ui/lib/utils"

import { InputField } from "@/components/form-fields"
import {
  addAccess,
  removeAccess,
  updateAccess,
  useAccessList,
  usePerson,
} from "@/hooks/use-access"
import { saveMember } from "@/hooks/use-member"
import {
  findAccess,
  mainAdminId,
  profileNames,
  profiles,
  type Access,
  type Profile,
} from "@/lib/access"
import { plainText } from "@/lib/format"
import { initials, isEmail, normalizeEmail } from "@/lib/member"

type Field = "name" | "email"

function PersonForm({
  access,
  onDone,
}: {
  access?: Access
  onDone: () => void
}) {
  const people = useAccessList()
  const person = usePerson()
  const [profile, setProfile] = React.useState<Profile>(
    access?.profile ?? "réservation directe"
  )
  const [errors, setErrors] = React.useState<Partial<Record<Field, string>>>({})
  const clear = (field: Field) =>
    setErrors((current) => ({ ...current, [field]: undefined }))

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        const name = String(data.get("name") ?? "").trim()
        const email = normalizeEmail(String(data.get("email") ?? ""))
        const same = findAccess(people, email)
        const next: typeof errors = {}
        if (!name) next.name = "Indique un nom."
        if (!isEmail(email)) next.email = "Vérifie l’adresse e-mail."
        else if (same && same.id !== access?.id)
          next.email = `Déjà dans la liste : ${same.name}.`
        setErrors(next)
        const first = (["name", "email"] as const).find((f) => next[f])
        if (first) {
          form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
          return
        }
        if (access) {
          updateAccess(access.id, { name, email, profile })
          // Il corrige sa propre adresse : il reste identifié.
          if (person?.email === access.email)
            saveMember({ ...person, name, email })
        } else addAccess({ name, email, profile })
        onDone()
      }}
    >
      <InputField
        name="name"
        label="Prénom et nom"
        error={errors.name}
        defaultValue={access?.name}
        autoComplete="off"
        onChange={() => clear("name")}
      />
      <InputField
        name="email"
        label="E-mail"
        type="email"
        error={errors.email}
        defaultValue={access?.email}
        autoComplete="off"
        autoCapitalize="none"
        onChange={() => clear("email")}
      />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Profil</legend>
        {profileNames.map((value) => (
          <label
            key={value}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition-colors hover:border-foreground/25 has-checked:border-primary has-checked:bg-stage has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="profile"
              value={value}
              checked={profile === value}
              onChange={() => setProfile(value)}
              className="size-4 shrink-0 accent-primary outline-none"
            />
            <span>
              <span className="block text-[0.9375rem] font-semibold">
                {profiles[value].label}
              </span>
              <span className="block text-sm text-muted-foreground">
                {profiles[value].description}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <DialogFooter className="-mx-6 -mb-6 px-6">
        <DialogClose
          render={<Button variant="outline" className="h-10 px-4" />}
        >
          Annuler
        </DialogClose>
        <Button type="submit" className="h-10 px-4">
          {access ? "Enregistrer" : "Ajouter"}
        </Button>
      </DialogFooter>
    </form>
  )
}

function PersonDialog({
  access,
  trigger,
}: {
  access?: Access
  trigger: React.ReactElement
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            {access ? `Modifier ${access.name}` : "Ajouter une personne"}
          </DialogTitle>
        </DialogHeader>
        <PersonForm access={access} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function RemoveDialog({ access }: { access: Access }) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            className="size-10 text-muted-foreground hover:text-status-alert"
            aria-label={`Retirer ${access.name}`}
          />
        }
      >
        <Trash2 aria-hidden />
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Retirer {access.name} ?
          </DialogTitle>
          <DialogDescription>
            Cette personne pourra seulement envoyer des demandes de réservation.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="-mx-6 -mb-6 px-6">
          <DialogClose
            render={<Button variant="outline" className="h-10 px-4" />}
          >
            Annuler
          </DialogClose>
          <Button
            variant="destructive"
            className="h-10 px-4"
            onClick={() => removeAccess(access.id)}
          >
            Retirer l’accès
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Qui a le droit de quoi. L'admin principal y figure toujours, sans pouvoir être modifié. */
export function AccessPanel() {
  const people = useAccessList()
  const [query, setQuery] = React.useState("")
  const wanted = plainText(query.trim())
  const shown = people.filter(({ name, email }) =>
    plainText(`${name} ${email}`).includes(wanted)
  )

  return (
    <section className="rounded-xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <h2 className="text-lg font-bold tracking-tight">
          Accès ({people.length})
        </h2>
        <PersonDialog
          trigger={
            <Button className="h-10 px-4">
              <Plus
                aria-hidden
                className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
              />
              Ajouter une personne
            </Button>
          }
        />
      </div>
      <div className="px-5 pt-4 pb-2">
        <div className="relative max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Rechercher une personne"
            placeholder="Nom ou e-mail"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-10 pl-9"
          />
        </div>
        {shown.length === 0 && (
          <p role="status" className="py-8 text-center text-muted-foreground">
            Personne à ce nom.
          </p>
        )}
        <ul className="mt-2">
          {shown.map((access) => {
            const main = access.id === mainAdminId
            return (
              <li
                key={access.id}
                className="flex items-center gap-3.5 border-b py-3 last:border-0"
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                    access.profile === "admin"
                      ? "bg-primary text-primary-foreground"
                      : "bg-stage text-primary"
                  )}
                >
                  {initials(access.name)}
                </span>
                <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                  <div className="min-w-0 sm:flex-1">
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] font-semibold">
                      {access.name}
                      {main && (
                        <span className="rounded-md bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                          Admin principal
                        </span>
                      )}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {access.email}
                    </p>
                  </div>
                  <p className="text-sm font-medium sm:w-48">
                    {profiles[access.profile].label}
                  </p>
                </div>
                <div className="flex w-20 shrink-0 justify-end">
                  {!main && (
                    <>
                      <PersonDialog
                        access={access}
                        trigger={
                          <Button
                            variant="ghost"
                            className="size-10 text-muted-foreground hover:text-foreground"
                            aria-label={`Modifier ${access.name}`}
                          >
                            <Pencil aria-hidden />
                          </Button>
                        }
                      />
                      <RemoveDialog access={access} />
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
