import * as React from "react"

import {
  readServerSnapshot,
  readSnapshot,
  subscribe,
  type Data,
} from "@/lib/database"

export function useSnapshot() {
  return React.useSyncExternalStore(subscribe, readSnapshot, readServerSnapshot)
}

/** Les données de la base ; DataGate garantit qu'elles sont chargées. */
export function useData(): Data {
  const { data } = useSnapshot()
  if (!data) throw new Error("useData doit être utilisé dans DataGate.")
  return data
}
