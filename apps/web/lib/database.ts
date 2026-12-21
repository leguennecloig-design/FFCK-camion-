import { createClient } from "@supabase/supabase-js"

import { readMember } from "@/hooks/use-member"
import type { Access, Profile } from "@/lib/access"
import type { HistoryEntry } from "@/lib/history"
import type { Reservation } from "@/lib/reservations"
import type { TeamInfo } from "@/lib/teams"
import type { Trailer } from "@/lib/trailers"
import type { Truck } from "@/lib/trucks"

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  // Pas de compte Supabase : l'e-mail donné sur l'appareil suffit.
  { auth: { persistSession: false, autoRefreshToken: false } }
)

/** Ce que la base renvoie : seulement ce que cette personne a le droit de voir. */
export type Data = {
  me: { name: string; profile: Profile } | null
  trucks: Truck[]
  trailers: Trailer[]
  reservations: Reservation[]
  access: Access[]
  history: HistoryEntry[]
  teams: (TeamInfo & { code: string })[]
  actions: string[]
  requestsOpen: boolean
}

export type Snapshot = {
  /** null tant que rien n'est chargé. */
  data: Data | null
  /** La personne à qui appartiennent ces données ; null pour un conducteur sans e-mail. */
  email: string | null
  /** Le premier chargement a échoué. */
  failed: boolean
  /** Des modifications attendent le réseau. */
  waiting: boolean
  /** Dernière modification refusée par la base. */
  refused: string | null
}

export type Operation =
  | "trip_start"
  | "trip_end"
  | "issue_add"
  | "reservation_add"
  | "reservation_accept"
  | "reservation_refuse"
  | "reservation_reopen"
  | "reservation_cancel"
  | "truck_add"
  | "truck_update"
  | "truck_archive"
  | "trailer_add"
  | "trailer_update"
  | "trailer_archive"
  | "access_save"
  | "access_remove"
  | "team_save"
  | "team_remove"
  | "action_add"
  | "action_remove"
  | "requests_open"

export type Upload = { path: string; blob: Promise<Blob> }

type Write = {
  email: string | null
  op: Operation
  values: Record<string, unknown>
  events: HistoryEntry[]
  upload?: Upload
  /** Une écriture en attente avec la même clé est remplacée (couleur qu'on fait glisser). */
  key?: string
}

const emptySnapshot: Snapshot = {
  data: null,
  email: null,
  failed: false,
  waiting: false,
  refused: null,
}

const RETRY_DELAY = 5_000
const BUCKET = "fichiers"

let snapshot = emptySnapshot
let lastAnswer = ""
let request = 0
let sending = false
let retry: ReturnType<typeof setTimeout> | undefined
const queue: Write[] = []
const listeners = new Set<() => void>()

function set(values: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...values }
  listeners.forEach((listener) => listener())
}

export const readSnapshot = () => snapshot
export const readServerSnapshot = () => emptySnapshot

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function dismissRefusal() {
  set({ refused: null })
}

function fileUrl(path: string | null) {
  if (!path) return null
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/** Relit la base ; ignoré si une modification est en cours, elle relira à la fin. */
export async function refresh() {
  if (queue.length > 0) return
  const current = ++request
  const email = readMember()?.email ?? null
  const { data, error } = await supabase.rpc("get_state", { p_email: email })
  if (current !== request || queue.length > 0) return
  if (error) {
    set({ failed: true })
    return
  }
  // Rien n'a changé : inutile de redessiner toute l'app.
  const answer = JSON.stringify([email, data])
  if (answer === lastAnswer && snapshot.data) {
    if (snapshot.failed) set({ failed: false })
    return
  }
  lastAnswer = answer
  const next = data as Data
  set({
    email,
    failed: false,
    data: {
      ...next,
      trucks: next.trucks.map((truck) => ({
        ...truck,
        issues: truck.issues.map((issue) => ({
          ...issue,
          photo: fileUrl(issue.photo),
        })),
        documents: truck.documents.map((document) => ({
          ...document,
          file: fileUrl(document.file),
        })),
      })),
    },
  })
}

/** Coupure ou serveur occupé : on réessaiera. Le reste est un vrai refus. */
function isTemporary(status: number) {
  return status === 0 || status === 408 || status === 429 || status >= 500
}

async function send(
  write: Write
): Promise<"ok" | "retry" | { refused: string }> {
  if (write.upload) {
    const blob = await write.upload.blob
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(write.upload.path, blob, { contentType: blob.type })
    if (error) {
      const { status, statusCode } = error as {
        status?: number
        statusCode?: string
      }
      const code = Number(statusCode ?? status) || (status ?? 0)
      // 409 : déjà envoyé lors d'un essai précédent.
      if (code !== 409) {
        if (isTemporary(code)) return "retry"
        // Un signalement compte plus que sa photo : il part sans elle.
        if (write.op !== "issue_add")
          return {
            refused:
              "Le fichier n’a pas été accepté (PDF ou photo, 10 Mo maximum).",
          }
        write.values = { ...write.values, photo: null }
      }
    }
    write.upload = undefined
  }
  const { error, status } = await supabase.rpc("save", {
    p_email: write.email,
    p_op: write.op,
    p_data: write.values,
    p_events: write.events,
  })
  if (!error) return "ok"
  if (isTemporary(status)) return "retry"
  // P0001 : message écrit pour l'utilisateur dans la base.
  return {
    refused:
      error.code === "P0001"
        ? error.message
        : "La modification n’a pas pu être enregistrée.",
  }
}

/** Envoie les modifications une par une, dans l'ordre. */
async function flush() {
  if (sending) return
  sending = true
  clearTimeout(retry)
  while (queue[0]) {
    const write = queue[0]
    const result = await send(write).catch(() => "retry" as const)
    if (result === "retry") {
      set({ waiting: true })
      retry = setTimeout(() => void flush(), RETRY_DELAY)
      break
    }
    queue.splice(queue.indexOf(write), 1)
    if (result !== "ok") {
      // Ce qui s'affiche n'est plus vrai : on relira la base même si elle n'a pas changé.
      lastAnswer = ""
      set({ refused: result.refused })
    }
  }
  sending = false
  if (queue.length === 0) {
    if (snapshot.waiting) set({ waiting: false })
    void refresh()
  }
}

/** Affiche la modification tout de suite, puis l'enregistre dans la base. */
export function commit(
  change: (data: Data) => Partial<Data>,
  op: Operation,
  values: Record<string, unknown>,
  events: HistoryEntry[] = [],
  { upload, key }: Pick<Write, "upload" | "key"> = {}
) {
  if (snapshot.data)
    set({ data: { ...snapshot.data, ...change(snapshot.data) } })
  lastAnswer = ""
  const write: Write = {
    email: snapshot.email,
    op,
    values,
    events,
    upload,
    key,
  }
  const index = key
    ? queue.findIndex((other, i) => other.key === key && (i > 0 || !sending))
    : -1
  if (index >= 0) queue[index] = write
  else queue.push(write)
  void flush()
}

/** Garde l'app à jour : signal en direct, retour sur l'app, et une vérification par minute. */
export function startSync() {
  const wake = () => {
    if (document.visibilityState !== "visible") return
    if (queue.length > 0) void flush()
    else void refresh()
  }
  // Fermer la page maintenant perdrait ce qui n'est pas encore envoyé.
  const warn = (event: BeforeUnloadEvent) => {
    if (queue.length > 0) event.preventDefault()
  }
  const channel = supabase
    .channel("ffck-camions")
    .on("broadcast", { event: "changed" }, () => void refresh())
    .subscribe()
  const timer = setInterval(wake, 60_000)
  document.addEventListener("visibilitychange", wake)
  window.addEventListener("online", wake)
  window.addEventListener("beforeunload", warn)
  return () => {
    void supabase.removeChannel(channel)
    clearInterval(timer)
    document.removeEventListener("visibilitychange", wake)
    window.removeEventListener("online", wake)
    window.removeEventListener("beforeunload", warn)
  }
}
