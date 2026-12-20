"use client"

import { Printer, QrCode } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"

import type { Truck } from "@/lib/trucks"

/** Imprime uniquement l'étiquette, sans le reste de la page. */
function printLabel(code: SVGSVGElement, truck: Truck) {
  const frame = document.createElement("iframe")
  frame.style.cssText = "position:fixed;width:0;height:0;border:0"
  frame.title = "Étiquette à imprimer"
  document.body.append(frame)

  const page = frame.contentDocument!
  page.title = `QR code ${truck.plate}`
  page.body.style.cssText =
    "margin:20mm;text-align:center;font-family:sans-serif"
  const copy = code.cloneNode(true) as SVGSVGElement
  copy.style.cssText = "width:90mm;height:90mm"
  const name = page.createElement("p")
  name.textContent = truck.name
  name.style.cssText = "font-size:22pt;font-weight:bold;margin:8mm 0 2mm"
  const plate = page.createElement("p")
  plate.textContent = truck.plate
  plate.style.cssText = "font-size:16pt;margin:0"
  page.body.append(copy, name, plate)

  frame.contentWindow!.addEventListener("afterprint", () => frame.remove())
  frame.contentWindow!.print()
}

function Label({ truck }: { truck: Truck }) {
  const code = React.useRef<SVGSVGElement>(null)
  return (
    <>
      <div className="grid justify-items-center gap-4 rounded-lg border py-6">
        <QRCodeSVG
          ref={code}
          value={`${window.location.origin}/membre/camion/${truck.id}`}
          size={208}
          level="M"
          title={`QR code de ${truck.name}`}
        />
        <p className="font-semibold">
          {truck.name}, {truck.plate}
        </p>
      </div>
      <Button
        className="h-10 px-4"
        onClick={() => code.current && printLabel(code.current, truck)}
      >
        <Printer aria-hidden />
        Imprimer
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
            QR code du camion
          </DialogTitle>
          <DialogDescription>
            À coller dans la cabine. Le membre le scanne pour prendre ou rendre
            le camion.
          </DialogDescription>
        </DialogHeader>
        <Label truck={truck} />
      </DialogContent>
    </Dialog>
  )
}
