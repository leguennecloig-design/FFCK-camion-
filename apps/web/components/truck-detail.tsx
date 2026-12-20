"use client"

import { ChevronLeft, Plus, Wrench } from "lucide-react"
import Link from "next/link"

import { Button } from "@workspace/ui/components/button"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"
import { cn } from "@workspace/ui/lib/utils"

import { AppTabsList, AppTabsTrigger } from "@/components/app-tabs"
import { Disclosure, DisclosureRow, ShortList } from "@/components/disclosure"
import { FormDialog } from "@/components/form-dialog"
import { Select } from "@/components/form-fields"
import { LicensePlate } from "@/components/license-plate"
import { PageTitle } from "@/components/page-title"
import { NewReservationDialog } from "@/components/new-reservation-dialog"
import { QrCodeDialog } from "@/components/qr-code-dialog"
import { ToneBadge, TruckStatusBadge } from "@/components/status-badge"
import { TeamLabel } from "@/components/team-swatch"
import { EditTruckDialog } from "@/components/truck-form-dialog"
import { Tilt } from "@/components/tilt"
import { TruckStage } from "@/components/truck-stage"
import { useTrucks } from "@/components/trucks-provider"
import { useToday } from "@/hooks/use-today"
import { checkDate, checkServiceKm, type Due } from "@/lib/alerts"
import { formatDate, formatKm, formatPeriod } from "@/lib/format"
import {
  issueStatuses,
  truckModels,
  type IssueStatus,
  type Truck,
} from "@/lib/trucks"

const issueDots: Record<IssueStatus, string> = {
  ouvert: "bg-status-alert",
  "en cours": "bg-status-service",
  réglé: "bg-status-available",
}

function BackLink() {
  return (
    <Link
      href="/camions"
      className="-ml-1.5 inline-flex h-9 items-center gap-1 rounded-md pr-2 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ChevronLeft className="size-4" aria-hidden />
      Tous les camions
    </Link>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-muted-foreground">{children}</p>
}

function Fact({
  label,
  children,
  note,
}: {
  label: string
  children: React.ReactNode
  note?: React.ReactNode
}) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[0.9375rem] font-semibold">{children}</dd>
      {note}
    </div>
  )
}

function DueNote({ due }: { due: Due | null }) {
  return (
    due && (
      <p
        className={cn(
          "mt-0.5 text-sm font-semibold",
          due.level === "urgent" ? "text-status-alert" : "text-status-service"
        )}
      >
        {due.text}
      </p>
    )
  )
}

function DueFact({ label, date }: { label: string; date: string | null }) {
  const today = useToday()
  return (
    <Fact
      label={label}
      note={today && <DueNote due={checkDate(today, date)} />}
    >
      {date ? formatDate(date) : "À renseigner"}
    </Fact>
  )
}

function ServiceFact({ truck }: { truck: Truck }) {
  const today = useToday()
  const { nextServiceKm, nextServiceDate } = truck
  const due =
    checkServiceKm(truck) ?? (today ? checkDate(today, nextServiceDate) : null)
  const parts = [
    nextServiceKm !== null && `${formatKm(nextServiceKm)} km`,
    nextServiceDate && formatDate(nextServiceDate),
  ].filter(Boolean)

  return (
    <Fact label="Prochaine révision" note={<DueNote due={due} />}>
      {parts.join(" ou ") || "À renseigner"}
    </Fact>
  )
}

function Summary({ truck }: { truck: Truck }) {
  const today = useToday()
  // Une échéance proche ne doit pas rester cachée dans « Plus d'infos ».
  const pollutionAlert = today && checkDate(today, truck.pollutionDue)
  const pollution = (
    <DueFact label="Contrôle antipollution" date={truck.pollutionDue} />
  )
  const current = truck.trips.find((trip) => trip.endKm === null)

  return (
    <section className="mt-5 grid overflow-hidden rounded-xl border lg:grid-cols-2">
      <Tilt>
        <TruckStage
          model={truck.model}
          moving={Boolean(current)}
          className="h-full min-h-56 lg:px-10"
          sizes="(min-width: 1024px) 512px, 100vw"
        />
      </Tilt>
      <div className="flex flex-col gap-6 p-5 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <LicensePlate value={truck.plate} />
          <p className="text-3xl leading-none font-bold tracking-tight whitespace-nowrap tabular-nums">
            {formatKm(truck.mileage)}
            <span className="ml-1.5 text-base font-medium tracking-normal text-muted-foreground">
              km
            </span>
          </p>
        </div>

        {current && (
          <div className="rounded-lg bg-status-taken-soft px-4 py-3 text-status-taken">
            <p className="font-semibold">
              {current.driver}, {current.action.toLowerCase()} à {current.place}
            </p>
            <p className="mt-0.5 text-sm">
              Retour prévu le {formatDate(current.to)}
            </p>
          </div>
        )}

        <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
          <Fact label="Dernière position">
            {truck.position ?? "Pas encore connue"}
          </Fact>
          <ServiceFact truck={truck} />
          <DueFact label="Contrôle technique" date={truck.inspectionDue} />
          <DueFact label="Assurance" date={truck.insuranceDue} />
          {pollutionAlert && pollution}
        </dl>
        <Disclosure label="Plus d’infos" className="-mt-2">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 pt-2">
            {!pollutionAlert && pollution}
            <Fact label="Référent">{truck.referent ?? "À renseigner"}</Fact>
            <Fact label="Places">{truck.seats ?? "À renseigner"}</Fact>
            <Fact label="Badge télépéage">
              {truck.tollBadge ?? "À renseigner"}
            </Fact>
          </dl>
        </Disclosure>
      </div>
    </section>
  )
}

function Logbook({ truck }: { truck: Truck }) {
  if (truck.trips.length === 0)
    return <Empty>Aucun trajet pour l’instant.</Empty>

  return (
    <ShortList limit={5}>
      {truck.trips.map((trip) => (
        <DisclosureRow
          key={`${trip.from}-${trip.driver}`}
          group="carnet"
          title={`${trip.action} à ${trip.place}`}
          detail={`${formatPeriod(trip.from, trip.to)}, ${trip.driver}`}
          aside={
            trip.endKm === null ? (
              <ToneBadge tone="blue">En cours</ToneBadge>
            ) : (
              <span className="font-semibold whitespace-nowrap tabular-nums">
                {formatKm(trip.endKm - trip.startKm)} km
              </span>
            )
          }
        >
          <dl className="grid gap-5 sm:grid-cols-3">
            <Fact label="Départ" note={<TripKm value={trip.startKm} />}>
              {trip.startPlace}, {trip.startTime}
            </Fact>
            <Fact
              label="Retour"
              note={trip.endKm !== null && <TripKm value={trip.endKm} />}
            >
              {trip.endKm === null
                ? `Prévu le ${formatDate(trip.to)}`
                : `${trip.endPlace}, ${trip.endTime}`}
            </Fact>
            <Fact label="Équipe">
              <TeamLabel team={trip.team} />
            </Fact>
          </dl>
        </DisclosureRow>
      ))}
    </ShortList>
  )
}

function TripKm({ value }: { value: number }) {
  return (
    <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
      {formatKm(value)} km au compteur
    </p>
  )
}

function Row({
  title,
  detail,
  note,
  media,
  children,
}: {
  title: string
  detail: string
  note?: React.ReactNode
  media?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b py-4 last:border-0">
      {media}
      <div className="min-w-48 flex-1">
        <p className="text-[0.9375rem] font-semibold">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
        {note}
      </div>
      {children}
    </li>
  )
}

function TabHeader({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2 pt-1 pb-2">{children}</div>
}

function Maintenance({ truck }: { truck: Truck }) {
  const { updateTruck } = useTrucks()
  const today = useToday() ?? undefined

  return (
    <>
      <TabHeader>
        <FormDialog
          title="Ajouter un entretien"
          submitLabel="Ajouter l’entretien"
          trigger={
            <Button className="h-10 px-3.5">
              <Plus
                aria-hidden
                className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
              />
              Ajouter un entretien
            </Button>
          }
          fields={[
            {
              name: "label",
              label: "Travaux faits",
              defaultValue: "Révision",
              required: "Indique ce qui a été fait.",
              wide: true,
            },
            {
              name: "date",
              label: "Date",
              type: "date",
              defaultValue: today,
              required: "Indique la date.",
            },
            {
              name: "mileage",
              label: "Kilométrage",
              type: "number",
              defaultValue: String(truck.mileage),
              required: "Indique le kilométrage.",
            },
            {
              name: "garage",
              label: "Garage",
              required: "Indique le garage.",
              wide: true,
            },
            {
              name: "nextServiceKm",
              label: "Prochaine révision (km)",
              type: "number",
              defaultValue: truck.nextServiceKm?.toString(),
            },
            {
              name: "nextServiceDate",
              label: "Prochaine révision (date)",
              type: "date",
              defaultValue: truck.nextServiceDate ?? undefined,
            },
          ]}
          onSubmit={({ text, number }) => {
            const mileage = number("mileage")!
            updateTruck(truck.id, {
              mileage: Math.max(truck.mileage, mileage),
              nextServiceKm: number("nextServiceKm"),
              nextServiceDate: text("nextServiceDate") || null,
              services: [
                {
                  date: text("date"),
                  label: text("label"),
                  mileage,
                  garage: text("garage"),
                },
                ...truck.services,
              ].sort((a, b) => b.date.localeCompare(a.date)),
            })
          }}
        />
        <FormDialog
          title="Immobiliser le camion"
          description="Le camion ne pourra pas être réservé sur ces dates."
          submitLabel="Immobiliser"
          trigger={
            <Button variant="outline" className="h-10 px-3.5">
              <Wrench aria-hidden />
              Immobiliser
            </Button>
          }
          fields={[
            {
              name: "reason",
              label: "Raison (contrôle technique, révision, panne…)",
              required: "Indique la raison.",
              wide: true,
            },
            {
              name: "from",
              label: "Du",
              type: "date",
              defaultValue: today,
              required: "Indique le début.",
            },
            {
              name: "to",
              label: "Au",
              type: "date",
              required: "Indique la fin prévue.",
            },
          ]}
          validate={({ text }): Record<string, string> =>
            text("to") < text("from")
              ? { to: "La fin doit être après le début." }
              : {}
          }
          onSubmit={({ text }) => {
            const downtime = {
              from: text("from"),
              to: text("to"),
              reason: text("reason"),
            }
            const now = today && downtime.from <= today && downtime.to >= today
            updateTruck(truck.id, {
              downtimes: [...truck.downtimes, downtime].sort((a, b) =>
                a.from.localeCompare(b.from)
              ),
              // Un camion dehors reste « pris » tant qu'il n'est pas rendu.
              ...(now &&
                truck.status === "disponible" && { status: "maintenance" }),
            })
          }}
        />
      </TabHeader>

      {truck.downtimes.length > 0 && (
        <section className="mt-3">
          <h2 className="font-bold tracking-tight">Immobilisations</h2>
          <ul>
            {truck.downtimes.map((downtime) => {
              const covers = (day: string) =>
                downtime.from <= day && downtime.to >= day
              return (
                <Row
                  key={`${downtime.from}-${downtime.reason}`}
                  title={downtime.reason}
                  detail={formatPeriod(downtime.from, downtime.to)}
                >
                  <Button
                    variant="outline"
                    className="h-10 px-3.5"
                    onClick={() => {
                      const downtimes = truck.downtimes.filter(
                        (other) => other !== downtime
                      )
                      const free =
                        today &&
                        truck.status === "maintenance" &&
                        covers(today) &&
                        !downtimes.some(
                          ({ from, to }) => from <= today && to >= today
                        )
                      updateTruck(truck.id, {
                        downtimes,
                        ...(free && { status: "disponible" }),
                      })
                    }}
                  >
                    {today && covers(today) ? "Remettre en service" : "Annuler"}
                  </Button>
                </Row>
              )
            })}
          </ul>
        </section>
      )}

      <section className="mt-5">
        <h2 className="font-bold tracking-tight">Entretiens faits</h2>
        {truck.services.length === 0 ? (
          <Empty>Aucun entretien enregistré.</Empty>
        ) : (
          <ul>
            {truck.services.map((service) => (
              <Row
                key={`${service.date}-${service.label}`}
                title={service.label}
                detail={`${formatDate(service.date)}, ${service.garage}`}
              >
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {formatKm(service.mileage)} km
                </span>
              </Row>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function Issues({ truck }: { truck: Truck }) {
  const { updateTruck } = useTrucks()
  const today = useToday()

  return (
    <>
      <TabHeader>
        <FormDialog
          title="Signaler un problème"
          submitLabel="Signaler"
          trigger={
            <Button className="h-10 px-3.5">
              <Plus
                aria-hidden
                className="transition-transform duration-300 group-hover/button:rotate-90 motion-reduce:transition-none"
              />
              Signaler un problème
            </Button>
          }
          fields={[
            {
              name: "description",
              label: "Description",
              type: "textarea",
              required: "Décris le problème.",
              wide: true,
            },
            {
              name: "author",
              label: "Signalé par",
              required: "Indique qui signale.",
              wide: true,
            },
            {
              name: "photo",
              label: "Photo (facultatif)",
              type: "file",
              accept: "image/*",
              wide: true,
            },
          ]}
          onSubmit={({ text, file }) => {
            const photo = file("photo")
            updateTruck(truck.id, {
              issues: [
                {
                  date: today!,
                  description: text("description"),
                  author: text("author"),
                  status: "ouvert",
                  photo: photo && URL.createObjectURL(photo),
                },
                ...truck.issues,
              ],
            })
          }}
        />
      </TabHeader>
      {truck.issues.length === 0 ? (
        <Empty>Aucun problème signalé.</Empty>
      ) : (
        <ul>
          {truck.issues.map((issue) => (
            <Row
              key={`${issue.date}-${issue.description}`}
              title={issue.description}
              detail={`${formatDate(issue.date)}, signalé par ${issue.author}`}
              media={
                issue.photo && (
                  <a
                    href={issue.photo}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {/* Photo locale (blob:), next/image ne peut pas l'optimiser. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={issue.photo}
                      alt={`Photo : ${issue.description}`}
                      className="size-16 rounded-lg object-cover"
                    />
                  </a>
                )
              }
            >
              <div className="flex shrink-0 items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    "size-2.5 rounded-full",
                    issueDots[issue.status]
                  )}
                />
                <Select
                  aria-label={`État : ${issue.description}`}
                  className="w-30"
                  value={issue.status}
                  onChange={(event) =>
                    updateTruck(truck.id, {
                      issues: truck.issues.map((other) =>
                        other === issue
                          ? {
                              ...issue,
                              status: event.target.value as IssueStatus,
                            }
                          : other
                      ),
                    })
                  }
                >
                  {issueStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status[0]!.toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>
            </Row>
          ))}
        </ul>
      )}
    </>
  )
}

function Documents({ truck }: { truck: Truck }) {
  const { updateTruck } = useTrucks()
  const today = useToday()

  return (
    <ul>
      {truck.documents.map((document) => (
        <Row
          key={document.type}
          title={document.type}
          detail={[
            document.addedOn
              ? `Ajouté le ${formatDate(document.addedOn)}`
              : "Pas encore ajouté",
            document.expiresOn && `expire le ${formatDate(document.expiresOn)}`,
          ]
            .filter(Boolean)
            .join(", ")}
          note={today && <DueNote due={checkDate(today, document.expiresOn)} />}
        >
          <div className="flex shrink-0 gap-2">
            {document.file && (
              <Button
                variant="outline"
                className="h-10 px-3.5"
                nativeButton={false}
                render={
                  <a href={document.file} target="_blank" rel="noreferrer" />
                }
              >
                Ouvrir
              </Button>
            )}
            <FormDialog
              title={document.type}
              submitLabel="Enregistrer"
              trigger={
                <Button variant="outline" className="h-10 px-3.5">
                  {document.addedOn ? "Remplacer" : "Ajouter"}
                </Button>
              }
              fields={[
                {
                  name: "file",
                  label: "Fichier (PDF ou photo)",
                  type: "file",
                  accept: "application/pdf,image/*",
                  required: "Choisis un fichier.",
                  wide: true,
                },
                {
                  name: "expiresOn",
                  label: "Date d’expiration (facultatif)",
                  type: "date",
                  wide: true,
                },
              ]}
              onSubmit={({ text, file }) =>
                updateTruck(truck.id, {
                  documents: truck.documents.map((other) =>
                    other === document
                      ? {
                          ...document,
                          addedOn: today,
                          expiresOn: text("expiresOn") || null,
                          file: URL.createObjectURL(file("file")!),
                        }
                      : other
                  ),
                })
              }
            />
          </div>
        </Row>
      ))}
    </ul>
  )
}

function TruckTabs({ truck }: { truck: Truck }) {
  const openIssues = truck.issues.filter(
    (issue) => issue.status !== "réglé"
  ).length

  return (
    <Tabs defaultValue="carnet" className="mt-8 gap-4">
      <AppTabsList>
        <AppTabsTrigger value="carnet">Carnet de bord</AppTabsTrigger>
        <AppTabsTrigger value="entretien">Entretien</AppTabsTrigger>
        <AppTabsTrigger value="problemes">
          Problèmes{openIssues > 0 && ` (${openIssues})`}
        </AppTabsTrigger>
        <AppTabsTrigger value="documents">Documents</AppTabsTrigger>
      </AppTabsList>
      <TabsContent value="carnet">
        <Logbook truck={truck} />
      </TabsContent>
      <TabsContent value="entretien">
        <Maintenance truck={truck} />
      </TabsContent>
      <TabsContent value="problemes">
        <Issues truck={truck} />
      </TabsContent>
      <TabsContent value="documents">
        <Documents truck={truck} />
      </TabsContent>
    </Tabs>
  )
}

export function TruckDetail({ id }: { id: string }) {
  const { trucks } = useTrucks()
  const truck = trucks.find((candidate) => candidate.id === id)

  if (!truck) {
    return (
      <>
        <BackLink />
        <div className="mt-3">
          <PageTitle>Camion introuvable</PageTitle>
        </div>
      </>
    )
  }

  return (
    <>
      <BackLink />
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <PageTitle>{truck.name}</PageTitle>
        <TruckStatusBadge status={truck.status} />
        <span className="text-[0.9375rem] text-muted-foreground">
          {truckModels[truck.model].label}, {truck.site}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <NewReservationDialog
            defaultTruckId={truck.id}
            label="Réserver"
            variant="outline"
          />
          <QrCodeDialog truck={truck} />
          <EditTruckDialog truck={truck} />
        </div>
      </div>
      <Summary truck={truck} />
      <TruckTabs truck={truck} />
    </>
  )
}
