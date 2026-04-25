"use client"

import type { ApiPayment } from "@/components/activity/types"
import { StatusDot } from "@/components/shared/shared"

export function Payments({
  items,
  unavailable,
  unavailableReason,
}: {
  items: ApiPayment[]
  unavailable?: boolean
  unavailableReason?: string
}) {
  if (unavailable) {
    return (
      <p className="text-sm text-muted-foreground">
        Transactions unavailable{unavailableReason ? `: ${unavailableReason}` : "."}
      </p>
    )
  }

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">No payment activity yet.</p>
  }

  return (
    <section>
      <div className="flex flex-col gap-3">
        {items.map((tx, index) => (
          <div key={`${tx.service}-${tx.time}-${index}`} className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-1.5">
                <StatusDot
                  className={tx.status === "completed" ? "bg-success" : "bg-pending"}
                  pulse={tx.status !== "completed"}
                />
                <span className="truncate text-foreground">{tx.service}</span>
              </div>
              <span className="ml-2 flex-none font-mono text-sm text-payment">
                {tx.amount} USDC
              </span>
            </div>
            <div className="flex items-center justify-between pl-[14px]">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-mono text-sm text-muted-foreground">{tx.hash ?? "-"}</span>
                {tx.arcscanUrl ? (
                  <a
                    href={tx.arcscanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-payment underline-offset-2 hover:underline"
                  >
                    ArcScan
                  </a>
                ) : null}
              </div>
              <span className="text-sm text-muted-foreground">{tx.time}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
