import * as React from "react"

export function getToday() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

const subscribe = () => () => {}

/** Date du jour (AAAA-MM-JJ), ou null pendant le rendu serveur. */
export function useToday() {
  return React.useSyncExternalStore(subscribe, getToday, () => null)
}
