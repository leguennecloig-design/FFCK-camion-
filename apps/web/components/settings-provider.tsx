"use client"

import * as React from "react"

import { useData } from "@/hooks/use-database"
import { toHistory } from "@/hooks/use-history"
import { commit } from "@/lib/database"
import { unknownTeam, type Team, type TeamInfo } from "@/lib/teams"

type SettingsContextValue = {
  teams: Record<Team, TeamInfo>
  teamNames: Team[]
  /** Infos d'une discipline, même si elle a été supprimée depuis. */
  teamInfo: (team: Team) => TeamInfo
  addTeam: (code: Team, label: string, color: string) => void
  updateTeam: (code: Team, values: Partial<TeamInfo>) => void
  removeTeam: (code: Team) => void
  actions: string[]
  addAction: (action: string) => void
  removeAction: (action: string) => void
  /** Les membres peuvent-ils envoyer des demandes ? */
  requestsOpen: boolean
  setRequestsOpen: (open: boolean) => void
}

const SettingsContext = React.createContext<SettingsContextValue | null>(null)

function settingHistory(title: string, detail: string) {
  return toHistory({ kind: "administration", title, detail })
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { teams: list, actions, requestsOpen } = useData()

  const value = React.useMemo<SettingsContextValue>(() => {
    const teams: Record<Team, TeamInfo> = Object.fromEntries(
      list.map(({ code, label, color }) => [code, { label, color }])
    )
    return {
      teams,
      teamNames: list.map(({ code }) => code),
      teamInfo: (team) => teams[team] ?? unknownTeam,
      addTeam: (code, label, color) =>
        commit(
          (data) => ({ teams: [...data.teams, { code, label, color }] }),
          "team_save",
          { code, label, color },
          settingHistory("Discipline ajoutée", label)
        ),
      updateTeam: (code, values) => {
        const team = { ...teams[code]!, ...values, code }
        commit(
          (data) => ({
            teams: data.teams.map((other) =>
              other.code === code ? team : other
            ),
          }),
          "team_save",
          team,
          [],
          { key: `team-${code}` }
        )
      },
      removeTeam: (code) =>
        commit(
          (data) => ({
            teams: data.teams.filter((other) => other.code !== code),
          }),
          "team_remove",
          { code },
          settingHistory("Discipline supprimée", teams[code]?.label ?? code)
        ),
      actions,
      addAction: (action) =>
        commit(
          (data) => ({
            actions: data.actions.includes(action)
              ? data.actions
              : [...data.actions, action],
          }),
          "action_add",
          { name: action },
          settingHistory("Motif ajouté", action)
        ),
      removeAction: (action) =>
        commit(
          (data) => ({
            actions: data.actions.filter((item) => item !== action),
          }),
          "action_remove",
          { name: action },
          settingHistory("Motif retiré", action)
        ),
      requestsOpen,
      setRequestsOpen: (open) =>
        commit(
          () => ({ requestsOpen: open }),
          "requests_open",
          { open },
          settingHistory(
            open ? "Demandes ouvertes" : "Demandes fermées",
            "Lien de réservation"
          )
        ),
    }
  }, [list, actions, requestsOpen])

  return <SettingsContext value={value}>{children}</SettingsContext>
}

export function useSettings() {
  const context = React.use(SettingsContext)
  if (!context) {
    throw new Error("useSettings doit être utilisé dans un SettingsProvider.")
  }
  return context
}
