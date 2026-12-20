import { MemberShell } from "@/components/membre/member-shell"

export default function MemberLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <MemberShell>{children}</MemberShell>
}
