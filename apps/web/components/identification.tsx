"use client"

import { useRouter } from "next/navigation"
import * as React from "react"

import { AppLogo } from "@/components/app-logo"
import { MemberForm } from "@/components/membre/member-form"
import { homeFor, type Profile } from "@/lib/access"

/** Le même écran pour tous les profils : l'e-mail suffit à ouvrir le bon espace. */
export function Identification() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-8 pb-10 sm:justify-center sm:pt-10">
      <AppLogo />
      <div className="mt-10 sm:rounded-2xl sm:border sm:p-8">
        <MemberForm member={null} />
      </div>
    </main>
  )
}

/** Page interdite à ce profil : retour dans son espace. */
export function GoHome({ profile }: { profile: Profile }) {
  const router = useRouter()
  React.useEffect(() => router.replace(homeFor(profile)), [router, profile])
  return null
}
