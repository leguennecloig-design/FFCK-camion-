/** Adresse complète d'une page, à partager : « localhost » n'existe pas pour un téléphone. */
export function appUrl(path: string) {
  const url = new URL(path, window.location.origin)
  const wifiAddress = process.env.NEXT_PUBLIC_WIFI_ADDRESS
  if (wifiAddress && url.hostname === "localhost") url.hostname = wifiAddress
  return url.href
}
