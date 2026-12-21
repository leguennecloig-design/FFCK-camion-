"use client"

import { CloudOff, X } from "lucide-react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"

import { AppLogo } from "@/components/app-logo"
import { useSnapshot } from "@/hooks/use-database"
import { useStoredMember } from "@/hooks/use-member"
import { dismissRefusal, refresh, startSync } from "@/lib/database"

/** Rien ne s'affiche avant les données de la bonne personne. */
export function DataGate({ children }: { children: React.ReactNode }) {
  const { data, email, failed, waiting, refused } = useSnapshot()
  const member = useStoredMember()
  const wanted = member === undefined ? undefined : (member?.email ?? null)

  React.useEffect(startSync, [])
  React.useEffect(() => {
    if (wanted !== undefined) void refresh()
  }, [wanted])

  if (!data || email !== wanted) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center">
        <AppLogo />
        {failed ? (
          <div role="alert" className="grid justify-items-center gap-4">
            <p className="text-muted-foreground">
              Connexion impossible. Vérifie ton réseau.
            </p>
            <Button className="h-11 px-5" onClick={() => void refresh()}>
              Réessayer
            </Button>
          </div>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            Chargement…
          </p>
        )}
      </main>
    )
  }

  return (
    <>
      {children}
      {(waiting || refused) && (
        <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[100] mx-auto grid w-[calc(100%-1.5rem)] max-w-md gap-2">
          {waiting && (
            <p
              role="status"
              className="flex items-center gap-3 rounded-xl border bg-status-service-soft px-4 py-3 text-[0.9375rem] font-medium text-status-service shadow-lg"
            >
              <CloudOff aria-hidden className="size-5 shrink-0" />
              Pas encore enregistré, envoi dès le retour du réseau. Garde la
              page ouverte.
            </p>
          )}
          {refused && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-xl border bg-background px-4 py-3 text-[0.9375rem] font-medium text-status-alert shadow-lg"
            >
              <span className="flex-1">Non enregistré. {refused}</span>
              <Button
                variant="ghost"
                className="size-10 shrink-0"
                aria-label="Fermer"
                onClick={dismissRefusal}
              >
                <X aria-hidden />
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
