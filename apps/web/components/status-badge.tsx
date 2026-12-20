import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"

import type { TruckStatus } from "@/lib/trucks"

const tones = {
  green: "bg-status-available-soft text-status-available",
  blue: "bg-status-taken-soft text-status-taken",
  orange: "bg-status-service-soft text-status-service",
  red: "bg-status-alert-soft text-status-alert",
  neutral: "bg-muted text-muted-foreground",
}

export type Tone = keyof typeof tones

export function ToneBadge({
  tone,
  children,
}: {
  tone: Tone
  children: React.ReactNode
}) {
  return (
    <Badge
      className={cn(
        "h-7 rounded-md px-2.5 text-[0.8125rem] font-semibold",
        tones[tone]
      )}
    >
      {children}
    </Badge>
  )
}

const truckStatuses: Record<TruckStatus, { label: string; tone: Tone }> = {
  disponible: { label: "Disponible", tone: "green" },
  pris: { label: "Pris", tone: "blue" },
  maintenance: { label: "En maintenance", tone: "orange" },
}

export function TruckStatusBadge({ status }: { status: TruckStatus }) {
  const { label, tone } = truckStatuses[status]
  return <ToneBadge tone={tone}>{label}</ToneBadge>
}
