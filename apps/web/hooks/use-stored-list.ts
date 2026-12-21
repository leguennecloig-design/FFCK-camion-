import * as React from "react"

import { createStore } from "@/lib/local-store"

/** Maquette : une liste gardée sur l'appareil, en attendant la base de données. */
export function createListStore<T>(key: string, initial: T[]) {
  const store = createStore(key)

  function parse(raw: string | null): T[] {
    if (!raw) return initial
    try {
      const value: unknown = JSON.parse(raw)
      return Array.isArray(value) ? (value as T[]) : initial
    } catch {
      return initial
    }
  }

  const read = () => parse(store.read())

  return {
    read,
    change(change: (items: T[]) => T[]) {
      store.write(JSON.stringify(change(read())))
    },
    useList() {
      const raw = React.useSyncExternalStore(
        store.subscribe,
        store.read,
        () => null
      )
      return React.useMemo(() => parse(raw), [raw])
    },
  }
}
