/** Identifiant unique ; crypto.randomUUID n'existe pas sur une adresse sans https. */
export function createId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}
