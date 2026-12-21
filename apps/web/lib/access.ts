/** Les conducteurs n'ont pas de profil : ils scannent le QR code sans e-mail. */
export type Profile = "admin" | "réservation directe" | "demande"

export type Access = {
  id: string
  name: string
  email: string
  profile: Profile
}

/** Le chef des camions : admin dès le départ, impossible à retirer. Son nom et son e-mail se changent ici. */
export const mainAdmin: Access = {
  id: "admin-principal",
  name: "Chef des camions",
  email: "chef.camions@example.com",
  profile: "admin",
}

export const profiles: Record<Profile, { label: string; description: string }> =
  {
    admin: {
      label: "Admin",
      description: "Accès à tout, y compris la gestion des accès.",
    },
    "réservation directe": {
      label: "Réservation directe",
      description: "Réserve un camion sans validation.",
    },
    demande: {
      label: "Demande de réservation",
      description: "Ses demandes doivent être acceptées.",
    },
  }

export const profileNames = Object.keys(profiles) as Profile[]

/** Tout e-mail absent de la liste peut quand même faire des demandes. */
export function findAccess(people: Access[], email: string) {
  return people.find((person) => person.email === email)
}

/** Gérer la flotte, les demandes et les accès. */
export function canManage(profile: Profile) {
  return profile === "admin"
}

/** Réserver sans validation et voir le planning de tout le monde. */
export function canBookDirectly(profile: Profile) {
  return profile === "admin" || profile === "réservation directe"
}

/** Page d'arrivée de chaque profil. */
export function homeFor(profile: Profile) {
  if (canManage(profile)) return "/"
  return canBookDirectly(profile) ? "/calendrier" : "/membre"
}

/** Le scan et la page d'un camion s'ouvrent à tout le monde, même sans e-mail. */
export function isOpenToAll(pathname: string) {
  return (
    pathname === "/membre/scanner" || pathname.startsWith("/membre/camion/")
  )
}

export function canOpen(profile: Profile, pathname: string) {
  if (isOpenToAll(pathname)) return true
  const requests = pathname === "/membre" || pathname.startsWith("/membre/")
  if (canManage(profile)) return !requests
  if (canBookDirectly(profile))
    return pathname === "/calendrier" || pathname === "/reservations"
  return requests
}
