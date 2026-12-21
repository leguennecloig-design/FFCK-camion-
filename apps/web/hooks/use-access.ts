import * as React from "react"

import { recordHistory } from "@/hooks/use-history"
import { readMember, useStoredMember } from "@/hooks/use-member"
import { createListStore } from "@/hooks/use-stored-list"
import {
  findAccess,
  mainAdmin,
  profiles,
  type Access,
  type Profile,
} from "@/lib/access"
import { exampleAccess } from "@/lib/example-data"
import type { HistoryEvent } from "@/lib/history"
import { createId } from "@/lib/id"
import type { Member } from "@/lib/member"

// L'admin principal n'est pas dans cette liste : rien ne peut le retirer ni changer son profil.
const store = createListStore<Access>("ffck-camions-acces", exampleAccess)

/** Note des actions dans l'historique, au nom de la personne identifiée. */
export function logHistory(...events: HistoryEvent[]) {
  const member = readMember()
  const access =
    member && findAccess([mainAdmin, ...store.read()], member.email)
  recordHistory(events, access?.name ?? member?.name ?? "Inconnu")
}

function logAccess(
  title: string,
  { name, email, profile }: Omit<Access, "id">
) {
  logHistory({
    kind: "administration",
    title,
    detail: `${name}, ${email}, ${profiles[profile].label}`,
  })
}

export function addAccess(values: Omit<Access, "id">) {
  logAccess("Accès ajouté", values)
  store.change((people) => [...people, { ...values, id: createId() }])
}

export function updateAccess(id: string, values: Omit<Access, "id">) {
  logAccess("Accès modifié", values)
  store.change((people) =>
    people.map((person) => (person.id === id ? { ...values, id } : person))
  )
}

export function removeAccess(id: string) {
  const removed = store.read().find((person) => person.id === id)
  if (removed) logAccess("Accès retiré", removed)
  store.change((people) => people.filter((person) => person.id !== id))
}

/** Toutes les personnes ajoutées, l'admin principal en premier. */
export function useAccessList() {
  const people = store.useList()
  return React.useMemo(
    () => [
      mainAdmin,
      ...people.filter(({ email }) => email !== mainAdmin.email),
    ],
    [people]
  )
}

export type Person = Member & { profile: Profile }

/**
 * La personne identifiée sur cet appareil : null si personne, undefined pendant le rendu serveur.
 * Son profil vient toujours de la liste des accès, jamais de l'appareil.
 */
export function usePerson(): Person | null | undefined {
  const member = useStoredMember()
  const people = useAccessList()
  return React.useMemo(() => {
    if (!member) return member
    const access = findAccess(people, member.email)
    return {
      ...member,
      name: access?.name ?? member.name,
      profile: access?.profile ?? "demande",
    }
  }, [member, people])
}
