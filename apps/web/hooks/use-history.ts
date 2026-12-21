import { useData } from "@/hooks/use-database"
import { readMember } from "@/hooks/use-member"
import { getToday } from "@/hooks/use-today"
import { readSnapshot } from "@/lib/database"
import type { HistoryEntry, HistoryEvent } from "@/lib/history"
import { createId } from "@/lib/id"
import { nowTime } from "@/lib/member"

/** Date des événements, au nom de la personne identifiée s'ils ne nomment pas déjà quelqu'un. */
export function toHistory(...events: HistoryEvent[]): HistoryEntry[] {
  const actor = readSnapshot().data?.me?.name ?? readMember()?.name ?? "Inconnu"
  const date = getToday()
  const time = nowTime()
  return events.map((event) => ({
    ...event,
    id: createId(),
    date,
    time,
    actor: event.actor ?? actor,
    truckIds: event.truckIds ?? [],
  }))
}

export function useHistory() {
  return useData().history
}
