import Image from "next/image"

import { cn } from "@workspace/ui/lib/utils"

import { truckModels, type TruckModel } from "@/lib/trucks"

/** Le camion de profil, posé sur une route vue en perspective. */
export function TruckStage({
  model,
  image,
  className,
  sizes,
  moving = false,
}: {
  model?: TruckModel
  /** Autre image de profil (remorque), à la place du modèle de camion. */
  image?: { src: string; width: number; height: number }
  className?: string
  sizes: string
  /** La ligne de la route défile, comme si le camion roulait. */
  moving?: boolean
}) {
  return (
    <div
      className={cn(
        "scene-3d relative flex items-end justify-center overflow-hidden bg-stage px-6 pt-8",
        className
      )}
    >
      <div aria-hidden className="road-3d" data-moving={moving || undefined} />
      <div className="tilt-depth relative w-full max-w-lg">
        <span aria-hidden className="truck-shadow bottom-2" />
        <Image
          src={image?.src ?? truckModels[model ?? "master"].image}
          alt=""
          width={image?.width ?? 1418}
          height={image?.height ?? 631}
          sizes={sizes}
          loading="eager"
          className={cn(
            "relative h-auto w-full pb-3",
            moving && "motion-safe:animate-bob"
          )}
        />
      </div>
    </div>
  )
}
