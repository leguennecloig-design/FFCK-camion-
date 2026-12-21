"use client"

import { usePathname } from "next/navigation"

import { GoHome, Identification } from "@/components/identification"
import { usePerson } from "@/hooks/use-access"
import { canOpen } from "@/lib/access"

/** Protège les pages de gestion et de planning, pas seulement le menu. */
export function PlanningGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const person = usePerson()

  if (person === undefined) return null
  if (!person) return <Identification />
  if (!canOpen(person.profile, pathname))
    return <GoHome profile={person.profile} />
  return children
}
