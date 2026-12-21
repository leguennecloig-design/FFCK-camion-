import * as React from "react"

import type { Member } from "@/lib/member"

/** Une valeur gardée sur le téléphone, partagée par tous les composants. */
function createStore(key: string) {
  const listeners = new Set<() => void>()
  /** Sert de secours si le navigateur refuse le stockage. */
  let memory: string | null = null

  return {
    read() {
      try {
        return localStorage.getItem(key) ?? memory
      } catch {
        return memory
      }
    },
    write(value: string) {
      memory = value
      try {
        localStorage.setItem(key, value)
      } catch {
        // Navigation privée : on s'en souvient jusqu'à la fermeture de la page.
      }
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      window.addEventListener("storage", listener)
      return () => {
        listeners.delete(listener)
        window.removeEventListener("storage", listener)
      }
    },
  }
}

const memberStore = createStore("ffck-camions-membre")
const driverStore = createStore("ffck-camions-conducteur")

export function saveMember(member: Member) {
  memberStore.write(JSON.stringify(member))
  driverStore.write(member.name)
}

/** Le conducteur ne donne que son nom, proposé d'office au prochain scan. */
export const saveDriverName = driverStore.write

function parse(raw: string | null | undefined): Member | null | undefined {
  if (!raw) return raw === undefined ? undefined : null
  try {
    const value = JSON.parse(raw) as Partial<Member> | null
    return value?.name && value.email ? (value as Member) : null
  } catch {
    return null
  }
}

/** La personne enregistrée sur ce téléphone : null si personne, undefined pendant le rendu serveur. */
export function useStoredMember() {
  const raw = React.useSyncExternalStore<string | null | undefined>(
    memberStore.subscribe,
    memberStore.read,
    () => undefined
  )
  return React.useMemo(() => parse(raw), [raw])
}

/** Dernier nom de conducteur donné sur ce téléphone, sinon celui du membre, sinon vide. */
export function useDriverName() {
  const name = React.useSyncExternalStore(
    driverStore.subscribe,
    driverStore.read,
    () => null
  )
  const member = useStoredMember()
  return name ?? member?.name ?? ""
}

export const MemberContext = React.createContext<Member | null>(null)

/** La personne qui utilise l'accueil ou les demandes ; MemberShell garantit qu'elle est connue. */
export function useMember() {
  const member = React.use(MemberContext)
  if (!member) {
    throw new Error("useMember doit être utilisé dans MemberShell.")
  }
  return member
}
