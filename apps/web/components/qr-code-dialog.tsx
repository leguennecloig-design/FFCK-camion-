"use client"

import { Printer, QrCode } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"

import { Tilt } from "@/components/tilt"
import { appUrl } from "@/lib/app-url"
import { truckModels, type Truck } from "@/lib/trucks"

const BLUE = "#1d3e94"
const INK = "#0f1b33"
const W = 300
const H = 420

/** Imprime uniquement l'étiquette, à 90 mm de large, avec la police de l'app. */
function printSticker(sticker: SVGSVGElement, truck: Truck) {
  const frame = document.createElement("iframe")
  frame.style.cssText = "position:fixed;width:0;height:0;border:0"
  frame.title = "Étiquette à imprimer"
  document.body.append(frame)

  const page = frame.contentDocument!
  page.title = `Étiquette ${truck.plate}`
  for (const style of document.querySelectorAll(
    'link[rel="stylesheet"], style'
  )) {
    page.head.append(style.cloneNode(true))
  }
  page.documentElement.className = document.documentElement.className
  page.body.style.cssText =
    "margin:0;display:flex;justify-content:center;padding-top:15mm;background:white"
  const copy = sticker.cloneNode(true) as SVGSVGElement
  copy.removeAttribute("class")
  copy.style.width = "90mm"
  copy.style.height = "auto"
  page.body.append(copy)

  // Laisse le temps à la police et au logo de se charger.
  setTimeout(() => {
    frame.contentWindow!.addEventListener("afterprint", () => frame.remove())
    frame.contentWindow!.print()
  }, 300)
}

/** Étiquette à coller dans la cabine, aux couleurs de la livrée FFCK. */
function Sticker({
  truck,
  url,
  ref,
}: {
  truck: Truck
  url: string
  ref: React.Ref<SVGSVGElement>
}) {
  const plateWidth = 30 + truck.plate.length * 11.5
  const plateX = (W - plateWidth) / 2

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Étiquette QR code de ${truck.name}, ${truck.plate}`}
      className="block h-auto w-full"
      style={{ fontFamily: "var(--font-sans), Arial, sans-serif" }}
    >
      <defs>
        <clipPath id={`sticker-${truck.id}`}>
          <rect width={W} height={H} rx="20" />
        </clipPath>
      </defs>
      <g clipPath={`url(#sticker-${truck.id})`}>
        <rect width={W} height={H} fill="#fff" />

        {/* Bandeau : le bleu de la fédé et les bandes claires de la livrée. */}
        <rect width={W} height="68" fill={BLUE} />
        <polygon points="190,0 238,0 206,68 158,68" fill="#3f7fd4" />
        <polygon points="246,0 300,0 300,4 268,68 214,68" fill="#2a5bb8" />
        <image href="/icon.svg" x="18" y="14" width="40" height="40" />
        <text x="68" y="41" fill="#fff" fontSize="21">
          <tspan fontWeight="800">FFCK</tspan>
          <tspan fontWeight="500"> Camions</tspan>
        </text>

        {/* Le QR code, avec le logo au centre. */}
        <rect
          x="44"
          y="90"
          width="212"
          height="212"
          rx="16"
          fill="#fff"
          stroke="#d3dce8"
        />
        <QRCodeSVG
          value={url}
          x={56}
          y={102}
          size={188}
          level="H"
          fgColor={INK}
          marginSize={0}
          imageSettings={{
            src: "/icon.svg",
            width: 40,
            height: 40,
            excavate: true,
          }}
        />

        <text
          x={W / 2}
          y="338"
          textAnchor="middle"
          fill={INK}
          fontSize="26"
          fontWeight="800"
          letterSpacing="-0.4"
        >
          {truck.name}
        </text>

        {/* Plaque d'immatriculation. */}
        <rect
          x={plateX}
          y="352"
          width={plateWidth}
          height="30"
          rx="4"
          fill="#fff"
          stroke={INK}
          strokeOpacity="0.7"
        />
        <path
          d={`M${plateX + 3.5} 352.5h11v29h-11a3 3 0 0 1-3-3v-23a3 3 0 0 1 3-3z`}
          fill="#1f4fa3"
        />
        <text
          x={plateX + 9}
          y="378"
          textAnchor="middle"
          fill="#fff"
          fontSize="8"
          fontWeight="700"
        >
          F
        </text>
        <text
          x={plateX + 15 + (plateWidth - 15) / 2}
          y="373"
          textAnchor="middle"
          fill={INK}
          fontSize="17"
          fontWeight="700"
          letterSpacing="1.2"
        >
          {truck.plate}
        </text>

        <text
          x={W / 2}
          y="404"
          textAnchor="middle"
          fill="#6b7280"
          fontSize="11"
        >
          {truckModels[truck.model].label} · {truck.site}
        </text>
      </g>
      <rect
        x="0.5"
        y="0.5"
        width={W - 1}
        height={H - 1}
        rx="19.5"
        fill="none"
        stroke="#d3dce8"
      />
    </svg>
  )
}

function Label({ truck }: { truck: Truck }) {
  const sticker = React.useRef<SVGSVGElement>(null)
  const url = appUrl(`/membre/camion/${truck.id}`)

  return (
    <>
      <div className="flex justify-center rounded-xl bg-stage px-6 py-7">
        <Tilt className="w-full max-w-64 rounded-[20px] shadow-[0_24px_48px_-24px_rgb(16_32_64/0.55)] motion-safe:animate-pop">
          <Sticker ref={sticker} truck={truck} url={url} />
        </Tilt>
      </div>
      <Button
        className="h-10 px-4"
        onClick={() => sticker.current && printSticker(sticker.current, truck)}
      >
        <Printer aria-hidden />
        Imprimer l’étiquette
      </Button>
    </>
  )
}

export function QrCodeDialog({ truck }: { truck: Truck }) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="outline" className="h-10 px-3.5" />}
      >
        <QrCode aria-hidden />
        QR code
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Étiquette du camion
          </DialogTitle>
        </DialogHeader>
        <Label truck={truck} />
      </DialogContent>
    </Dialog>
  )
}
