import type { GuardItem } from "@/components/guards/types"
import type { OmniClawConfigData } from "@/lib/omniclaw-client"

/** Fallback guards when backend data is unavailable */
export const fallbackGuardItems: GuardItem[] = [
  {
    id: "daily-budget",
    label: "Daily Budget",
    value: "Not set",
    helper: "No budget guard configured",
    icon: "wallet",
  },
  {
    id: "rate-limit",
    label: "Rate Limit",
    value: "No limit",
    helper: "No rate limit guard configured",
    icon: "gauge",
  },
  {
    id: "recipients",
    label: "Recipients",
    value: "Any",
    helper: "No recipient guard configured",
    icon: "users-three",
  },
  {
    id: "manual-review-threshold",
    label: "Manual Review",
    value: "Off",
    helper: "No confirmation guard configured",
    icon: "shield-check",
  },
]

/** Build guard items from live backend config status */
export function toGuardItems(config?: OmniClawConfigData): GuardItem[] {
  if (!config) return fallbackGuardItems

  const supports = config.supports || {}
  return [
    {
      id: "daily-budget",
      label: "Daily Budget",
      value: supports.budget_guard ? "Active" : "Not set",
      helper: supports.budget_guard
        ? "Budget guard is active on wallet"
        : "Use /guards/budget to configure",
      icon: "wallet",
    },
    {
      id: "rate-limit",
      label: "Rate Limit",
      value: supports.budget_guard ? "SDK managed" : "No limit",
      helper: "Managed by OmniClaw SDK",
      icon: "gauge",
    },
    {
      id: "recipients",
      label: "Recipients",
      value: supports.recipient_guard ? "Filtered" : "Any",
      helper: supports.recipient_guard
        ? "Recipient guard is active"
        : "No recipient guard configured",
      icon: "users-three",
    },
    {
      id: "manual-review-threshold",
      label: "Manual Review",
      value: supports.budget_guard ? "Available" : "Off",
      helper: supports.budget_guard
        ? "Confirmation guard available via SDK"
        : "No confirmation guard configured",
      icon: "shield-check",
    },
  ]
}
