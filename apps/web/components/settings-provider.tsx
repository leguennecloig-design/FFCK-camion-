"use client"

import * as React from "react"

import {
  defaultActions,
  defaultTeams,
  inkFor,
  unknownTeam,
  type Team,
  type TeamInfo,
} from "@/lib/teams"

type SettingsContextValue = {
  teams: Record<Team, TeamInfo>
  teamNames: Team[]
  /** Infos d'une discipline, même si elle a été supprimée depuis. */
  teamInfo: (team: Team) => TeamInfo
  addTeam: (code: Team, label: string, color: string) => void
  updateTeam: (code: Team, values: Partial<Omit<TeamInfo, "ink">>) => void
  removeTeam: (code: Team) => void
  actions: string[]
  addAction: (action: string) => void
  removeAction: (action: string) => void
  /** Les membres peuvent-ils envoyer des demandes ? */
  requestsOpen: boolean
  setRequestsOpen: (open: boolean) => void
}

const SettingsContext = React.createContext<SettingsContextValue | null>(null)

// Maquette : les réglages vivent en mémoire jusqu'au branchement de la base de données.
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [teams, setTeams] = React.useState(defaultTeams)
  const [actions, setActions] = React.useState(defaultActions)
  const [requestsOpen, setRequestsOpen] = React.useState(true)

  const value = React.useMemo<SettingsContextValue>(
    () => ({
      teams,
      teamNames: Object.keys(teams),
      teamInfo: (team) => teams[team] ?? unknownTeam,
      addTeam: (code, label, color) =>
        setTeams((current) => ({
          ...current,
          [code]: { label, color, ink: inkFor(color) },
        })),
      updateTeam: (code, values) =>
        setTeams((current) => {
          const next = { ...current[code]!, ...values }
          return { ...current, [code]: { ...next, ink: inkFor(next.color) } }
        }),
      removeTeam: (code) =>
        setTeams((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([key]) => key !== code)
          )
        ),
      actions,
      addAction: (action) =>
        setActions((current) =>
          current.includes(action) ? current : [...current, action]
        ),
      removeAction: (action) =>
        setActions((current) => current.filter((item) => item !== action)),
      requestsOpen,
      setRequestsOpen,
    }),
    [teams, actions, requestsOpen]
  )

  return <SettingsContext value={value}>{children}</SettingsContext>
}

export function useSettings() {
  const context = React.use(SettingsContext)
  if (!context) {
    throw new Error("useSettings doit être utilisé dans un SettingsProvider.")
  }
  return context
}
