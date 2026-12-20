"use client"

import { usePathname } from "next/navigation"

/** Chaque page arrive en glissant doucement vers le haut. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return (
    <div key={pathname} className="motion-safe:animate-page-in">
      {children}
    </div>
  )
}
