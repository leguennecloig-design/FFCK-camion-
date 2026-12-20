"use client"

import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

const MAX_TILT = 5

/** Fait pivoter son contenu de quelques degrés vers la souris, pour donner du relief. */
export function Tilt({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const element = ref.current
    if (!element || event.pointerType !== "mouse") return
    const box = element.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width - 0.5
    const y = (event.clientY - box.top) / box.height - 0.5
    element.dataset.active = ""
    element.style.setProperty("--tilt-y", (x * MAX_TILT * 2).toFixed(2))
    element.style.setProperty("--tilt-x", (-y * MAX_TILT * 2).toFixed(2))
  }

  function onPointerLeave() {
    const element = ref.current
    if (!element) return
    delete element.dataset.active
    element.style.setProperty("--tilt-x", "0")
    element.style.setProperty("--tilt-y", "0")
  }

  return (
    <div
      ref={ref}
      className={cn("tilt", className)}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </div>
  )
}
