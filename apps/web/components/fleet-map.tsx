"use client"

import "maplibre-gl/dist/maplibre-gl.css"

import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl"
import Image from "next/image"
import * as React from "react"
import { createPortal } from "react-dom"

import { cn } from "@workspace/ui/lib/utils"

import type { Coordinates, TruckLocation } from "@/lib/places"
import { truckModels, type TruckStatus } from "@/lib/trucks"

// Le bundler de Next ne trouve pas seul le worker de MapLibre.
setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href
)

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron"
const FRANCE: [Coordinates, Coordinates] = [
  [-5.2, 42.2],
  [8.4, 51.2],
]

const statusDots: Record<TruckStatus, string> = {
  disponible: "bg-status-available",
  pris: "bg-status-taken",
  maintenance: "bg-status-service",
}

const statusLabels: Record<TruckStatus, string> = {
  disponible: "disponible",
  pris: "pris",
  maintenance: "en maintenance",
}

type PlacedTruck = TruckLocation & { place: string; coordinates: Coordinates }

function isPlaced(location: TruckLocation): location is PlacedTruck {
  return location.place !== null && location.coordinates !== null
}

/** Affiche du contenu React dans un marqueur de la carte. */
function MapMarker({
  map,
  position: [lng, lat],
  raised,
  children,
}: {
  map: MapLibreMap
  position: Coordinates
  raised: boolean
  children: React.ReactNode
}) {
  const [element] = React.useState(() => document.createElement("div"))

  React.useEffect(() => {
    const marker = new Marker({ element, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, element, lng, lat])

  React.useEffect(() => {
    element.style.zIndex = raised ? "1" : ""
  }, [element, raised])

  return createPortal(children, element)
}

function setFrenchLabels(map: MapLibreMap) {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol") continue
    const field = map.getLayoutProperty(layer.id, "text-field")
    if (!JSON.stringify(field ?? "").includes("name")) continue
    map.setLayoutProperty(layer.id, "text-field", [
      "coalesce",
      ["get", "name:fr"],
      ["get", "name:latin"],
      ["get", "name"],
    ])
  }
}

export function FleetMap({
  locations,
  selectedId,
  onSelect,
}: {
  locations: TruckLocation[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const container = React.useRef<HTMLDivElement>(null)
  const [map, setMap] = React.useState<MapLibreMap | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    if (!container.current) return

    const instance = new MapLibreMap({
      container: container.current,
      style: STYLE_URL,
      bounds: FRANCE,
      fitBoundsOptions: { padding: 16 },
      dragRotate: false,
      pitchWithRotate: false,
      locale: {
        "NavigationControl.ZoomIn": "Zoomer",
        "NavigationControl.ZoomOut": "Dézoomer",
        "AttributionControl.ToggleAttribution": "Afficher les sources",
        "Map.Title": "Carte des camions",
      },
    })
    instance.touchZoomRotate.disableRotation()
    instance.addControl(
      new NavigationControl({ showCompass: false }),
      "top-right"
    )

    let loaded = false
    instance.on("load", () => {
      loaded = true
      setFrenchLabels(instance)
      setFailed(false)
      setMap(instance)
    })
    instance.on("error", () => {
      if (!loaded) setFailed(true)
    })

    return () => {
      setMap(null)
      instance.remove()
    }
  }, [])

  const placed = locations.filter(isPlaced)
  const groups = new Map<string, PlacedTruck[]>()
  for (const location of placed) {
    groups.set(location.place, [
      ...(groups.get(location.place) ?? []),
      location,
    ])
  }

  const selected = placed.find(({ truck }) => truck.id === selectedId)
  const [lng, lat] = selected?.coordinates ?? []

  React.useEffect(() => {
    if (!map || lng === undefined || lat === undefined) return
    map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 7.5) })
  }, [map, selectedId, lng, lat])

  return (
    <div className="relative size-full overflow-hidden rounded-xl border bg-stage">
      <div ref={container} className="size-full" />

      {failed && !map && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center font-medium">
          La carte ne s’affiche pas. Vérifie ta connexion internet puis recharge
          la page.
        </p>
      )}

      {map &&
        [...groups].map(([place, group]) => (
          <MapMarker
            key={place}
            map={map}
            position={group[0]!.coordinates}
            raised={group.some(({ truck }) => truck.id === selectedId)}
          >
            <div className="rounded-lg border border-foreground/15 bg-card p-1 shadow-md">
              {group.map(({ truck }) => (
                <button
                  key={truck.id}
                  type="button"
                  onClick={() => onSelect(truck.id)}
                  aria-label={`${truck.name}, ${statusLabels[truck.status]}, ${place}`}
                  aria-pressed={truck.id === selectedId}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 font-sans text-[0.8125rem] font-semibold whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-status-taken-soft"
                >
                  <span
                    className={cn(
                      "size-2.5 shrink-0 rounded-full",
                      statusDots[truck.status]
                    )}
                  />
                  <Image
                    src={truckModels[truck.model].image}
                    alt=""
                    width={1418}
                    height={631}
                    sizes="48px"
                    className="hidden h-auto w-10 sm:block"
                  />
                  {truck.name}
                </button>
              ))}
            </div>
            <div
              aria-hidden
              className="mx-auto -mt-[7px] mb-1 size-3 rotate-45 border-r border-b border-foreground/15 bg-card"
            />
          </MapMarker>
        ))}
    </div>
  )
}
