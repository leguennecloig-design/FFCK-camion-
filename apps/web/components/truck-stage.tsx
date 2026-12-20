import Image from "next/image"

import { cn } from "@workspace/ui/lib/utils"

import { truckModels, type TruckModel } from "@/lib/trucks"

/** Le camion vu de profil, posé au sol. */
export function TruckStage({
  model,
  className,
  sizes,
}: {
  model: TruckModel
  className?: string
  sizes: string
}) {
  return (
    <div
      className={cn(
        "relative flex items-end justify-center bg-stage px-6 pt-8",
        className
      )}
    >
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-7 bg-road" />
      <Image
        src={truckModels[model].image}
        alt=""
        width={1418}
        height={631}
        sizes={sizes}
        loading="eager"
        className="relative h-auto w-full max-w-lg pb-3"
      />
    </div>
  )
}
