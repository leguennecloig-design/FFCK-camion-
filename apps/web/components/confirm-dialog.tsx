"use client"

import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"

/** Demande confirmation, ou explique pourquoi l'action est impossible. */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  blocked,
  onConfirm,
}: {
  trigger: React.ReactElement
  title: string
  description: string
  confirmLabel: string
  /** Raison qui empêche l'action ; remplace la description et le bouton. */
  blocked?: string | null
  onConfirm: () => void
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            {title}
          </DialogTitle>
          <DialogDescription>{blocked ?? description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="-mx-6 -mb-6 px-6">
          <DialogClose
            render={<Button variant="outline" className="h-10 px-4" />}
          >
            Fermer
          </DialogClose>
          {!blocked && (
            <Button
              variant="destructive"
              className="h-10 px-4"
              onClick={() => {
                setOpen(false)
                onConfirm()
              }}
            >
              {confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
