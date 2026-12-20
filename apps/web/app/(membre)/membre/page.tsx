import type { Metadata } from "next"

import { MemberHome } from "@/components/membre/member-home"

export const metadata: Metadata = { title: "Accueil membre" }

export default function MemberHomePage() {
  return <MemberHome />
}
