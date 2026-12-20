"use client"

import { Camera, ChevronRight } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"

import { useTrucks } from "@/components/trucks-provider"
import { truckModels } from "@/lib/trucks"

type Detector = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>
}
type DetectorClass = new (options: { formats: string[] }) => Detector

const CODE = /\/membre\/camion\/([^/?#]+)/

/** Lecture du QR code avec la caméra, quand le navigateur sait le faire ; sinon, choix du camion dans la liste. */
export function Scanner() {
  const router = useRouter()
  const { trucks } = useTrucks()
  const video = React.useRef<HTMLVideoElement>(null)
  const [state, setState] = React.useState<
    "idle" | "starting" | "scanning" | "unsupported" | "denied"
  >("idle")

  React.useEffect(() => {
    if (state !== "starting") return
    const Barcode = (window as unknown as { BarcodeDetector?: DetectorClass })
      .BarcodeDetector
    if (!Barcode || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported")
      return
    }
    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false
    const detector = new Barcode({ formats: ["qr_code"] })

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (media) => {
        stream = media
        if (stopped || !video.current) return
        video.current.srcObject = media
        await video.current.play()
        setState("scanning")
        const tick = async () => {
          if (stopped || !video.current) return
          const codes = await detector.detect(video.current).catch(() => [])
          const match = codes
            .map(({ rawValue }) => rawValue.match(CODE))
            .find(Boolean)
          if (match) router.push(`/membre/camion/${match[1]}`)
          else frame = requestAnimationFrame(tick)
        }
        tick()
      })
      .catch(() => setState("denied"))

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [state, router])

  const scanning = state === "scanning" || state === "starting"

  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
        Scanner le camion
      </h1>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">
        Vise le QR code collé dans la cabine, au départ et au retour.
      </p>

      <div className="relative mt-5 aspect-square overflow-hidden rounded-2xl bg-[#0f1b33]">
        <video
          ref={video}
          muted
          playsInline
          className={scanning ? "size-full object-cover" : "hidden"}
        />
        {/* Viseur : quatre coins et une ligne qui balaie. */}
        <div aria-hidden className="pointer-events-none absolute inset-10">
          {[
            "top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl",
            "top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl",
            "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl",
            "bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl",
          ].map((corner) => (
            <span
              key={corner}
              className={`absolute size-12 border-white/90 ${corner}`}
            />
          ))}
          <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-white/80 shadow-[0_0_16px_4px_rgb(255_255_255/0.35)] motion-safe:animate-[scan_2.2s_ease-in-out_infinite_alternate]" />
        </div>
        {!scanning && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-10 text-center text-white">
            {state === "idle" ? (
              <Button
                className="h-12 gap-2 rounded-xl bg-white px-5 text-base font-semibold text-primary hover:bg-white/90"
                onClick={() => setState("starting")}
              >
                <Camera aria-hidden className="size-5" />
                Ouvrir la caméra
              </Button>
            ) : (
              <p className="text-[0.9375rem] leading-relaxed text-white/90">
                {state === "denied"
                  ? "La caméra n’est pas autorisée. "
                  : "Ce navigateur ne lit pas les QR codes. "}
                Ouvre l’appareil photo du téléphone et vise le QR code : le lien
                s’ouvre directement.
              </p>
            )}
          </div>
        )}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-bold tracking-tight">
          Ou choisis le camion
        </h2>
        <ul className="mt-2">
          {trucks.map((truck) => (
            <li key={truck.id} className="border-b last:border-0">
              <Link
                href={`/membre/camion/${truck.id}`}
                className="group flex min-h-16 items-center gap-3.5 rounded-sm py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-12 w-20 shrink-0 items-end justify-center rounded-lg bg-stage px-1.5 pb-1">
                  <Image
                    src={truckModels[truck.model].image}
                    alt=""
                    width={1418}
                    height={631}
                    sizes="80px"
                    className="h-auto w-full transition-transform duration-300 group-active:translate-x-1"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{truck.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {truck.plate}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-5 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
