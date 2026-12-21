import { createListStore } from "@/hooks/use-stored-list"
import { getToday } from "@/hooks/use-today"
import {
  exampleHistory,
  type HistoryEntry,
  type HistoryEvent,
} from "@/lib/history"
import { createId } from "@/lib/id"
import { nowTime } from "@/lib/member"

const store = createListStore<HistoryEntry>(
  "ffck-camions-historique",
  exampleHistory
)

/** Au-delà, les plus anciennes lignes gardées sur l'appareil s'effacent. */
const LIMIT = 2000

/** `actor` : la personne identifiée, si l'événement ne nomme pas déjà quelqu'un. */
export function recordHistory(events: HistoryEvent[], actor: string) {
  if (events.length === 0) return
  const date = getToday()
  const time = nowTime()
  store.change((entries) =>
    [
      ...entries,
      ...events.map((event) => ({
        ...event,
        id: createId(),
        date,
        time,
        actor: event.actor ?? actor,
        truckIds: event.truckIds ?? [],
      })),
    ].slice(-LIMIT)
  )
}

export const useHistory = store.useList
