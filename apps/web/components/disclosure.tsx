"use client"

import { ChevronDown } from "lucide-react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

/** Petit menu déroulant pour ranger ce qui n'est pas essentiel. */
export function Disclosure({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <details className={cn("group/more", className)}>
      <summary className="flex h-10 w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform duration-300 group-open/more:rotate-180"
        />
      </summary>
      {children}
    </details>
  )
}

/** Ligne de liste qui s'ouvre au clic. Dans un même groupe, une seule reste ouverte. */
export function DisclosureRow({
  group,
  title,
  detail,
  aside,
  leading,
  children,
}: {
  group: string
  /** Image ou pastille à gauche du titre. */
  leading?: React.ReactNode
  title: string
  detail: React.ReactNode
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <li className="border-b last:border-0">
      <details name={group} className="group/row">
        <summary className="group/sum flex min-h-16 cursor-pointer list-none items-center gap-4 rounded-sm py-3.5 outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          {leading}
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold transition-colors duration-200 group-hover/sum:text-primary">
              {title}
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {detail}
            </span>
          </span>
          {aside}
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-[rotate,translate,color] duration-300 group-open/row:rotate-180 group-hover/sum:text-primary motion-safe:group-hover/sum:translate-y-0.5 motion-safe:group-open/row:group-hover/sum:-translate-y-0.5"
          />
        </summary>
        <div className="pt-1 pb-6 motion-safe:group-open/row:animate-fade-up">
          {children}
        </div>
      </details>
    </li>
  )
}

/** Liste raccourcie, avec un bouton pour voir la suite. */
export function ShortList({
  limit,
  className,
  children,
}: {
  limit: number
  className?: string
  children: React.ReactNode[]
}) {
  const [expanded, setExpanded] = React.useState(false)
  const hidden = children.length - limit

  return (
    <>
      <ul className={className}>
        {expanded ? children : children.slice(0, limit)}
      </ul>
      {hidden > 0 && (
        <Button
          variant="ghost"
          className="-ml-2.5 h-10 px-2.5 text-primary"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Voir moins" : `Voir tout (${children.length})`}
        </Button>
      )}
    </>
  )
}
