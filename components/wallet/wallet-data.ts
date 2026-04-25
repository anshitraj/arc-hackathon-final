import type { WalletBalance } from "@/components/wallet/types"
import type { OmniClawBalanceData } from "@/lib/omniclaw-client"

const unavailableBalance = "Unavailable"

export const fallbackWalletBalances: WalletBalance[] = [
  {
    label: "EOA",
    amount: unavailableBalance,
    statusColor: "bg-muted-foreground",
  },
  {
    label: "Circle",
    amount: unavailableBalance,
    statusColor: "bg-route",
  },
  {
    label: "Gateway",
    amount: unavailableBalance,
    statusColor: "bg-success",
  },
]

export function toWalletBalances(balanceData?: OmniClawBalanceData): WalletBalance[] {
  const balances = balanceData?.balances
  if (!balances) {
    return fallbackWalletBalances
  }

  const fmt = (v: string | null | undefined): string => {
    if (!v) return unavailableBalance
    const cleaned = v.replace(/\s*USDC\s*$/i, "").trim()
    return `${cleaned} USDC`
  }

  return [
    {
      label: "EOA",
      amount: balances.eoa_usdc ? fmt(balances.eoa_usdc) : unavailableBalance,
      statusColor: "bg-muted-foreground",
    },
    {
      label: "Circle",
      amount: balances.circle_wallet_usdc
        ? fmt(balances.circle_wallet_usdc)
        : unavailableBalance,
      statusColor: "bg-route",
      copyValue: balanceData?.wallet_id,
    },
    {
      label: "Gateway",
      amount: balances.gateway_usdc ? fmt(balances.gateway_usdc) : unavailableBalance,
      statusColor: "bg-success",
    },
  ]
}