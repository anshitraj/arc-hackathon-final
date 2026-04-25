"use client"

import * as React from "react"

import {
  mapBackendTransaction,
  mapSessionActivity,
} from "@/components/activity/activity-data"
import { Deposits } from "@/components/activity/deposits"
import { Payments } from "@/components/activity/payments"
import { type ApiPayment } from "@/components/activity/types"
import { Withdrawals } from "@/components/activity/withdrawals"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  getSessionActivity,
  getTransactions,
  OMNICLAW_ACTIVITY_EVENT,
  OMNICLAW_REFRESH_EVENT,
} from "@/lib/omniclaw-client"

function dedupe(items: ApiPayment[]): ApiPayment[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = `${item.service}-${item.hash}-${item.time}-${item.amount}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function Transactions() {
  const [allActivity, setAllActivity] = React.useState<ApiPayment[]>([])
  const [payments, setPayments] = React.useState<ApiPayment[]>([])
  const [deposits, setDeposits] = React.useState<ApiPayment[]>([])
  const [withdrawals, setWithdrawals] = React.useState<ApiPayment[]>([])
  const [unavailable, setUnavailable] = React.useState(false)
  const [unavailableReason, setUnavailableReason] = React.useState<string | undefined>(undefined)

  const load = React.useCallback(async () => {
    const response = await getTransactions()
    const backend = response.data?.items || []
    const session = getSessionActivity()

    const mappedBackend = backend.map(mapBackendTransaction)
    const mappedSession = session.map(mapSessionActivity)

    const all = dedupe([...mappedSession, ...mappedBackend])
    setAllActivity(all)

    setPayments(all.filter((item) => !item.service.toLowerCase().includes("deposit") && !item.service.toLowerCase().includes("withdraw")))
    setDeposits(all.filter((item) => item.service.toLowerCase().includes("deposit")))
    setWithdrawals(all.filter((item) => item.service.toLowerCase().includes("withdraw")))
    const hasAnyActivity = all.length > 0
    const nextUnavailable = (response.unavailable || (!response.ok && !response.blocked)) && !hasAnyActivity
    setUnavailable(nextUnavailable)
    setUnavailableReason(nextUnavailable ? (response.error || "Unknown backend error") : undefined)
  }, [])

  const onchainCount = React.useMemo(
    () => allActivity.filter((item) => Boolean(item.hash && item.hash.trim())).length,
    [allActivity]
  )

  const txLastHour = React.useMemo(() => {
    const cutoff = Date.now() - 60 * 60 * 1000
    return allActivity.filter((item) => {
      if (!item.timestamp) return false
      const parsed = new Date(item.timestamp).getTime()
      return Number.isFinite(parsed) && parsed >= cutoff
    }).length
  }, [allActivity])

  const progressToTarget = Math.min(100, Math.round((onchainCount / 50) * 100))

  React.useEffect(() => {
    void load()
  }, [load])

  React.useEffect(() => {
    const refreshListener = () => {
      void load()
    }
    window.addEventListener(OMNICLAW_REFRESH_EVENT, refreshListener)
    window.addEventListener(OMNICLAW_ACTIVITY_EVENT, refreshListener)
    return () => {
      window.removeEventListener(OMNICLAW_REFRESH_EVENT, refreshListener)
      window.removeEventListener(OMNICLAW_ACTIVITY_EVENT, refreshListener)
    }
  }, [load])

  return (
    <section>
      <div className="mb-4 rounded-lg border border-divider bg-card p-3">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">
          Transaction Frequency
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground">Onchain tx observed</p>
            <p className="font-mono text-foreground">{onchainCount}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Last hour</p>
            <p className="font-mono text-foreground">{txLastHour} tx/h</p>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Demo target: 50+ onchain transactions ({progressToTarget}% reached)
        </p>
      </div>

      <Tabs defaultValue="payments" className="gap-3">
        <TabsList variant="line" className="w-full justify-between">
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="deposits">Deposits</TabsTrigger>
          <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
        </TabsList>

        <TabsContent value="payments" className="mt-4">
          <Payments items={payments} unavailable={unavailable} unavailableReason={unavailableReason} />
        </TabsContent>

        <TabsContent value="deposits" className="mt-4">
          <Deposits items={deposits} unavailable={unavailable} unavailableReason={unavailableReason} />
        </TabsContent>

        <TabsContent value="withdrawals" className="mt-4">
          <Withdrawals items={withdrawals} unavailable={unavailable} unavailableReason={unavailableReason} />
        </TabsContent>
      </Tabs>
    </section>
  )
}
