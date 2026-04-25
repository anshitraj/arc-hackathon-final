import type { OmniClawTransaction, SessionActivity } from "@/lib/omniclaw-client"

export type ActivityEntry = {
  service: string
  amount: string
  hash: string | null
  arcscanUrl?: string | null
  time: string
  timestamp?: string
  status: "completed" | "pending"
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return "just now"

  const value = new Date(iso)
  if (Number.isNaN(value.getTime())) return "just now"

  const diffSeconds = Math.floor((Date.now() - value.getTime()) / 1000)
  if (diffSeconds < 60) return "just now"
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`
  return `${Math.floor(diffSeconds / 86400)}d ago`
}

function mapBackendStatus(status?: string): "completed" | "pending" {
  if (!status) return "pending"
  const normalized = status.toLowerCase()
  return normalized.includes("complete") || normalized.includes("confirmed")
    ? "completed"
    : "pending"
}

export function mapBackendTransaction(tx: OmniClawTransaction): ActivityEntry {
  return {
    service: tx.direction || "payment",
    amount: tx.amount || "0",
    hash: tx.tx_hash || null,
    arcscanUrl: tx.arcscan_url || null,
    time: formatRelativeTime(tx.created_at),
    timestamp: tx.created_at || undefined,
    status: mapBackendStatus(tx.status),
  }
}

export function mapSessionActivity(tx: SessionActivity): ActivityEntry {
  const explorer = process.env.NEXT_PUBLIC_ARC_EXPLORER_URL || "https://testnet.arcscan.app"
  const arcscanUrl = tx.hash ? `${explorer.replace(/\/$/, "")}/tx/${tx.hash}` : null

  return {
    service: tx.service,
    amount: tx.amount,
    hash: tx.hash,
    arcscanUrl,
    time: formatRelativeTime(tx.timestamp),
    timestamp: tx.timestamp,
    status: tx.status,
  }
}
