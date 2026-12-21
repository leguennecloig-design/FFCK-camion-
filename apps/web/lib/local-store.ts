/** Une valeur gardée sur le téléphone, partagée par tous les composants. */
export function createStore(key: string) {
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
    clear() {
      memory = null
      try {
        localStorage.removeItem(key)
      } catch {
        // Rien n'était enregistré.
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
