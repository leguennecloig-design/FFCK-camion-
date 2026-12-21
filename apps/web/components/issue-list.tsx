"use client"

import { Check, ShieldCheck } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"
import { cn } from "@workspace/ui/lib/utils"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { DisclosureRow } from "@/components/disclosure"
import { ImmobilizeDialog } from "@/components/immobilize-dialog"
import { ToneBadge } from "@/components/status-badge"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { daysBetween, formatDate } from "@/lib/format"
import {
  endDowntime,
  findDowntime,
  truckModels,
  type Issue,
  type IssueStatus,
  type Truck,
} from "@/lib/trucks"

function age(from: string, today: string) {
  const days = daysBetween(from, today)
  if (days <= 0) return "Aujourd’hui"
  return `Depuis ${days} jour${days > 1 ? "s" : ""}`
}

function IssueRow({
  truck,
  issue,
  onDone,
}: {
  truck: Truck
  issue: Issue
  onDone: (message: string) => void
}) {
  const { updateTruck } = useTrucks()
  const today = useToday()
  const downtime = today ? findDowntime(truck, today) : undefined
  const settled = issue.status === "réglé"

  function move(status: IssueStatus, message: string) {
    updateTruck(truck.id, {
      issues: truck.issues.map((other) =>
        other === issue ? { ...issue, status } : other
      ),
    })
    onDone(`${message} : ${truck.name}, ${issue.description}.`)
  }

  return (
    <DisclosureRow
      group="problemes"
      leading={
        <span className="flex h-12 w-20 shrink-0 items-end justify-center rounded-md bg-stage px-1.5 pb-1.5">
          <Image
            src={truckModels[truck.model].image}
            alt=""
            width={1418}
            height={631}
            sizes="80px"
            className={cn(
              "h-auto w-full transition-transform duration-500 motion-safe:group-hover/sum:translate-x-1",
              settled && "opacity-50"
            )}
          />
        </span>
      }
      title={issue.description}
      detail={
        <>
          <span className="font-medium text-foreground">{truck.name}</span>,{" "}
          {issue.author}, {formatDate(issue.date)}
        </>
      }
      aside={
        <span className="hidden shrink-0 items-center gap-4 sm:flex">
          {!settled && downtime && (
            <ToneBadge tone="orange">Immobilisé</ToneBadge>
          )}
          {!settled && today && (
            <span className="text-sm font-medium tabular-nums">
              {age(issue.date, today)}
            </span>
          )}
          {issue.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- photo locale (blob:)
            <img
              src={issue.photo}
              alt=""
              className="size-12 rounded-md object-cover"
            />
          )}
        </span>
      }
    >
      <div className="grid gap-5 sm:pl-24">
        {issue.photo && (
          <a
            href={issue.photo}
            target="_blank"
            rel="noreferrer"
            className="w-fit rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- photo locale (blob:) */}
            <img
              src={issue.photo}
              alt={`Photo : ${issue.description}`}
              className="max-h-72 rounded-lg"
            />
          </a>
        )}
        {!settled && downtime && (
          <p className="text-sm">
            <span className="font-semibold">{downtime.reason}</span>, immobilisé
            jusqu’au {formatDate(downtime.to)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {issue.status === "ouvert" && (
            <Button
              className="h-10 px-4"
              onClick={() => move("en cours", "Problème pris en charge")}
            >
              Prendre en charge
            </Button>
          )}
          {!settled && (
            <Button
              variant={issue.status === "ouvert" ? "outline" : "default"}
              className="h-10 px-4"
              onClick={() => move("réglé", "Problème réglé")}
            >
              <Check aria-hidden />
              Marquer réglé
            </Button>
          )}
          {issue.status !== "ouvert" && (
            <Button
              variant="outline"
              className="h-10 px-4"
              onClick={() => move("ouvert", "Problème remis à traiter")}
            >
              Remettre à traiter
            </Button>
          )}
          {!settled &&
            today &&
            (downtime ? (
              <Button
                variant="outline"
                className="h-10 px-4"
                onClick={() => {
                  updateTruck(truck.id, endDowntime(truck, downtime, today))
                  onDone(`${truck.name} est remis en service.`)
                }}
              >
                Remettre en service
              </Button>
            ) : (
              <ImmobilizeDialog truck={truck} reason={issue.description} />
            ))}
          <Button
            variant="ghost"
            nativeButton={false}
            className="h-10 px-4 text-primary"
            render={<Link href={`/camions/${truck.id}`} />}
          >
            Voir le camion
          </Button>
        </div>
      </div>
    </DisclosureRow>
  )
}

const sections = [
  {
    status: "ouvert",
    label: "À traiter",
    empty: "Aucun problème technique à traiter.",
  },
  {
    status: "en cours",
    label: "En cours",
    empty: "Aucune réparation en cours.",
  },
  {
    status: "réglé",
    label: "Réglés",
    empty: "Aucun problème technique réglé.",
  },
] as const

/** Les problèmes de tous les camions, du signalement à la réparation. */
export function IssueList() {
  const { trucks } = useTrucks()
  const [message, setMessage] = React.useState("")
  const issues = trucks
    .flatMap((truck) => truck.issues.map((issue) => ({ truck, issue })))
    .sort((a, b) => b.issue.date.localeCompare(a.issue.date))

  return (
    <Tabs
      defaultValue="ouvert"
      className="mt-6 gap-4"
      onValueChange={() => setMessage("")}
    >
      <AppTabsList>
        {sections.map(({ status, label }) => (
          <AppTabsTrigger key={status} value={status}>
            {label} (
            {issues.filter(({ issue }) => issue.status === status).length})
          </AppTabsTrigger>
        ))}
      </AppTabsList>
      <p
        role="status"
        key={message}
        className="flex items-center gap-3 rounded-lg bg-status-available-soft px-4 py-3 text-[0.9375rem] font-medium text-status-available empty:hidden motion-safe:animate-fade-up"
      >
        {message && <Check aria-hidden className="size-5 shrink-0" />}
        {message}
      </p>
      {sections.map(({ status, empty }) => {
        const items = issues.filter(({ issue }) => issue.status === status)
        return (
          <TabsContent key={status} value={status}>
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-14 text-center text-muted-foreground">
                <span className="flex size-12 items-center justify-center rounded-full bg-stage">
                  <ShieldCheck aria-hidden className="size-6 text-primary" />
                </span>
                {empty}
              </div>
            ) : (
              <ul>
                {items.map(({ truck, issue }) => (
                  <IssueRow
                    key={`${truck.id}-${issue.date}-${issue.description}`}
                    truck={truck}
                    issue={issue}
                    onDone={setMessage}
                  />
                ))}
              </ul>
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
