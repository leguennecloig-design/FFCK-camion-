"use client"

import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@workspace/ui/components/dialog"

import { BigButton } from "@/components/membre/big-button"
import { charter } from "@/lib/charter"

/** Dernière étape du départ : le camion n'est pris qu'une fois la charte lue. */
export function CharterDialog({
  open,
  onOpenChange,
  onAccept,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAccept: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 p-5 text-base sm:max-w-md">
        <DialogTitle className="pr-8 text-xl font-bold tracking-tight">
          Charte d’utilisation
        </DialogTitle>
        <CharterContent onAccept={onAccept} />
      </DialogContent>
    </Dialog>
  )
}

/** Remonté à chaque ouverture : la case est toujours à cocher de nouveau. */
function CharterContent({ onAccept }: { onAccept: () => void }) {
  const [read, setRead] = React.useState(false)

  return (
    <>
      <div
        role="region"
        aria-label="Texte de la charte"
        tabIndex={0}
        className="grid min-h-40 flex-1 content-start gap-3 overflow-y-auto rounded-xl border p-4 text-[0.9375rem] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {charter.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <label className="flex min-h-13 cursor-pointer items-center gap-3 rounded-xl border px-4 font-medium has-checked:border-primary has-checked:bg-stage has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        <input
          type="checkbox"
          checked={read}
          onChange={(event) => setRead(event.target.checked)}
          className="size-5 shrink-0 accent-primary outline-none"
        />
        J’ai lu la charte
      </label>
      <BigButton type="button" disabled={!read} onClick={onAccept}>
        Valider
      </BigButton>
    </>
  )
}
