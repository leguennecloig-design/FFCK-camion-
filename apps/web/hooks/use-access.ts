import * as React from "react"

import { useData } from "@/hooks/use-database"
import { toHistory } from "@/hooks/use-history"
import { useStoredMember } from "@/hooks/use-member"
import { profiles, type Access, type Profile } from "@/lib/access"
import { commit, readSnapshot } from "@/lib/database"
import { createId } from "@/lib/id"
import type { Member } from "@/lib/member"

function accessHistory(
  title: string,
  { name, email, profile }: Omit<Access, "id">
) {
  return toHistory({
    kind: "administration",
    title,
    detail: `${name}, ${email}, ${profiles[profile].label}`,
  })
}

export function addAccess(values: Omit<Access, "id">) {
  const person = { ...values, id: createId() }
  commit(
    ({ access }) => ({ access: [...access, person] }),
    "access_save",
    person,
    accessHistory("Accès ajouté", values)
  )
}

export function updateAccess(id: string, values: Omit<Access, "id">) {
  const person = { ...values, id }
  commit(
    ({ access }) => ({
      access: access.map((other) => (other.id === id ? person : other)),
    }),
    "access_save",
    person,
    accessHistory("Accès modifié", values)
  )
}

export function removeAccess(id: string) {
  const removed = readSnapshot().data?.access.find((other) => other.id === id)
  if (!removed) return
  commit(
    ({ access }) => ({ access: access.filter((other) => other.id !== id) }),
    "access_remove",
    { id },
    accessHistory("Accès retiré", removed)
  )
}

/** Toutes les personnes ajoutées, l'admin principal en premier. */
export function useAccessList() {
  return useData().access
}

export type Person = Member & { profile: Profile }

/**
 * La personne identifiée sur cet appareil : null si personne, undefined pendant le rendu serveur.
 * Son profil vient toujours de la base, jamais de l'appareil.
 */
export function usePerson(): Person | null | undefined {
  const member = useStoredMember()
  const { me } = useData()
  return React.useMemo(
    () =>
      member && {
        ...member,
        name: me?.name ?? member.name,
        profile: me?.profile ?? "demande",
      },
    [member, me]
  )
}
