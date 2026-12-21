"use client"

import { Check, Copy, Plus, Share2, Trash2, X } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"
import { cn } from "@workspace/ui/lib/utils"

import { AccessPanel } from "@/components/access-panel"
import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { FormField } from "@/components/form-fields"
import { useReservations } from "@/components/reservations-provider"
import { useSettings } from "@/components/settings-provider"
import { useTrucks } from "@/components/trucks-provider"
import { appUrl } from "@/lib/app-url"

/** Couleurs proposées : celles du calendrier, puis quelques autres. Pas de rouge, réservé aux alertes. */
const palette = [
  "#114db7",
  "#52bfde",
  "#8c67e6",
  "#eecf28",
  "#ee8625",
  "#e25398",
  "#367f35",
  "#1f2734",
  "#6a4320",
  "#0f8a80",
  "#9bbf3b",
  "#8a93a3",
]

function Panel({
  title,
  aside,
  children,
}: {
  title: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {aside}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex items-center gap-3 rounded-full text-[0.9375rem] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors duration-200",
          checked ? "bg-status-available" : "bg-input"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200",
            checked && "translate-x-5"
          )}
        />
      </span>
      {label}
    </button>
  )
}

function BookingLink() {
  const { requestsOpen, setRequestsOpen } = useSettings()
  const [url, setUrl] = React.useState("")
  const [copied, setCopied] = React.useState(false)
  const [canShare, setCanShare] = React.useState(false)

  React.useEffect(() => {
    setUrl(appUrl("/membre/demande"))
    setCanShare("share" in navigator)
  }, [])

  async function copy() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <Panel
      title="Lien de réservation"
      aside={
        <Switch
          checked={requestsOpen}
          onChange={setRequestsOpen}
          label={requestsOpen ? "Demandes ouvertes" : "Demandes fermées"}
        />
      }
    >
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="grid gap-3">
          <div className="flex gap-2">
            <Input
              readOnly
              value={url}
              aria-label="Lien de réservation"
              onFocus={(event) => event.currentTarget.select()}
              className="h-11 font-medium"
            />
            <Button className="h-11 w-28 shrink-0" onClick={copy}>
              {copied ? (
                <Check aria-hidden className="motion-safe:animate-pop" />
              ) : (
                <Copy aria-hidden />
              )}
              {copied ? "Copié" : "Copier"}
            </Button>
          </div>
          {canShare && (
            <Button
              variant="outline"
              className="h-11 w-fit px-4"
              onClick={() =>
                navigator.share({ title: "Réserver un camion FFCK", url })
              }
            >
              <Share2 aria-hidden />
              Partager
            </Button>
          )}
        </div>
        {url && (
          <div
            className={cn(
              "w-fit rounded-xl border bg-white p-3 transition-opacity",
              !requestsOpen && "opacity-40"
            )}
          >
            <QRCodeSVG
              value={url}
              size={132}
              level="M"
              fgColor="#1d3e94"
              title="QR code du lien de réservation"
            />
          </div>
        )}
      </div>
    </Panel>
  )
}

function Disciplines() {
  const { teams, teamNames, addTeam, updateTeam, removeTeam } = useSettings()
  const { reservations } = useReservations()
  const { trucks } = useTrucks()
  const [color, setColor] = React.useState(palette[0]!)
  const [errors, setErrors] = React.useState<{ code?: string; label?: string }>(
    {}
  )

  const uses = (team: string) =>
    reservations.filter((item) => item.team === team).length +
    trucks.flatMap((truck) => truck.trips).filter((trip) => trip.team === team)
      .length

  return (
    <div className="grid gap-6">
      <Panel title="Nouvelle discipline">
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            const form = event.currentTarget
            const data = new FormData(form)
            const code = String(data.get("code") ?? "")
              .trim()
              .toUpperCase()
            const label = String(data.get("label") ?? "").trim()
            const next: typeof errors = {}
            if (!code) next.code = "Indique un code court."
            else if (teams[code]) next.code = "Ce code existe déjà."
            if (!label) next.label = "Indique un nom."
            setErrors(next)
            if (next.code || next.label) return
            addTeam(code, label, color)
            form.reset()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <FormField name="code" label="Code" error={errors.code}>
              {(control) => (
                <Input
                  {...control}
                  className="h-10 uppercase"
                  placeholder="FREESTYLE"
                  autoComplete="off"
                />
              )}
            </FormField>
            <FormField name="label" label="Nom" error={errors.label}>
              {(control) => (
                <Input
                  {...control}
                  className="h-10"
                  placeholder="Freestyle"
                  autoComplete="off"
                />
              )}
            </FormField>
          </div>
          <div>
            <p className="text-sm font-medium">Couleur</p>
            <div
              role="radiogroup"
              aria-label="Couleur"
              className="mt-2 flex flex-wrap items-center gap-2"
            >
              {palette.map((swatch) => (
                <label
                  key={swatch}
                  className={cn(
                    "relative flex size-9 cursor-pointer items-center justify-center rounded-lg border border-foreground/15 transition-transform duration-150 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 motion-safe:hover:scale-110",
                    color === swatch && "ring-2 ring-foreground ring-offset-2"
                  )}
                  style={{ backgroundColor: swatch }}
                >
                  <input
                    type="radio"
                    name="color"
                    value={swatch}
                    checked={color === swatch}
                    onChange={() => setColor(swatch)}
                    className="sr-only"
                    aria-label={swatch}
                  />
                </label>
              ))}
              <label className="relative flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                <span
                  aria-hidden
                  className="size-4 rounded border border-foreground/20"
                  style={{ backgroundColor: color }}
                />
                Autre
                <input
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>
          <Button type="submit" className="h-10 w-fit px-4">
            <Plus
              aria-hidden
              className="transition-transform duration-300 group-hover/button:rotate-90"
            />
            Ajouter la discipline
          </Button>
        </form>
      </Panel>

      <Panel title={`Disciplines (${teamNames.length})`}>
        <ul className="-my-2">
          {teamNames.map((code) => {
            const team = teams[code]!
            const count = uses(code)
            return (
              <li
                key={code}
                className="flex items-center gap-4 border-b py-3 last:border-0 motion-safe:animate-fade-up"
              >
                <label
                  className="relative size-9 shrink-0 cursor-pointer rounded-lg border border-foreground/15 transition-transform duration-150 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 motion-safe:hover:scale-110"
                  style={{ backgroundColor: team.color }}
                >
                  <input
                    type="color"
                    value={team.color}
                    aria-label={`Couleur de ${team.label}`}
                    onChange={(event) =>
                      updateTeam(code, { color: event.target.value })
                    }
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9375rem] font-semibold">
                    {team.label}
                  </p>
                  <p className="text-sm text-muted-foreground">{code}</p>
                </div>
                <span className="hidden text-sm text-muted-foreground tabular-nums sm:block">
                  {count} trajet{count > 1 ? "s" : ""} ou réservation
                  {count > 1 ? "s" : ""}
                </span>
                <Button
                  variant="ghost"
                  className="size-9 text-muted-foreground hover:text-status-alert"
                  aria-label={`Supprimer ${team.label}`}
                  title={count > 0 ? "Déjà utilisée" : undefined}
                  disabled={count > 0}
                  onClick={() => removeTeam(code)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      </Panel>
    </div>
  )
}

function Actions() {
  const { actions, addAction, removeAction } = useSettings()
  const [error, setError] = React.useState<string>()

  return (
    <Panel title={`Motifs (${actions.length})`}>
      <ul className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <li
            key={action}
            className="flex h-10 items-center gap-1 rounded-full border pr-1 pl-4 text-[0.9375rem] font-medium motion-safe:animate-pop"
          >
            {action}
            <button
              type="button"
              aria-label={`Retirer ${action}`}
              disabled={actions.length === 1}
              onClick={() => removeAction(action)}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <form
        noValidate
        className="mt-5 flex max-w-md items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const value = String(new FormData(form).get("action") ?? "").trim()
          if (!value) return setError("Indique un motif.")
          if (actions.includes(value)) return setError("Ce motif existe déjà.")
          addAction(value)
          form.reset()
          setError(undefined)
        }}
      >
        <FormField
          name="action"
          label="Nouveau motif"
          error={error}
          className="flex-1"
        >
          {(control) => (
            <Input
              {...control}
              className="h-10"
              placeholder="Formation"
              autoComplete="off"
              onChange={() => setError(undefined)}
            />
          )}
        </FormField>
        <Button type="submit" className="mt-[1.375rem] h-10 px-4">
          Ajouter
        </Button>
      </form>
    </Panel>
  )
}

export function AdminSettings() {
  return (
    <Tabs defaultValue="acces" className="mt-6 gap-4">
      <AppTabsList>
        <AppTabsTrigger value="acces">Accès</AppTabsTrigger>
        <AppTabsTrigger value="lien">Lien de réservation</AppTabsTrigger>
        <AppTabsTrigger value="disciplines">Disciplines</AppTabsTrigger>
        <AppTabsTrigger value="motifs">Motifs</AppTabsTrigger>
      </AppTabsList>
      <TabsContent value="acces">
        <AccessPanel />
      </TabsContent>
      <TabsContent value="lien">
        <BookingLink />
      </TabsContent>
      <TabsContent value="disciplines">
        <Disciplines />
      </TabsContent>
      <TabsContent value="motifs">
        <Actions />
      </TabsContent>
    </Tabs>
  )
}
