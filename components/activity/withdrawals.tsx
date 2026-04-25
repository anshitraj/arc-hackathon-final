"use client"

import { ArrowUpIcon } from "@phosphor-icons/react"

import type { WithdrawalActivity } from "@/components/activity/types"
import { CopyButton, StatusDot } from "@/components/shared/shared"
import { cn } from "@/lib/utils"

export function Withdrawals({
  items,
  unavailable,
  unavailableReason,
}: {
  items: WithdrawalActivity[]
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
    return <p className="text-sm text-muted-foreground">No withdrawal activity yet.</p>
  }

  return (
    <section>
      <div className="flex flex-col gap-3">
        {items.map((activity, index) => (
          <div key={`${activity.hash}-${index}`} className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-1.5">
                <ArrowUpIcon size={14} className="text-muted-foreground" />
                <span className="text-foreground">Withdrawal</span>
                <StatusDot
                  className={activity.status === "completed" ? "bg-success" : "bg-pending"}
                  pulse={activity.status !== "completed"}
                />
              </div>
              <span className={cn("ml-2 flex-none font-mono text-sm text-muted-foreground")}>
                -{activity.amount} USDC
              </span>
            </div>
            <div className="flex items-center justify-between pl-5.5">
              <div className="flex items-center gap-1">
                <span className="font-mono text-sm text-muted-foreground">{activity.hash ?? "-"}</span>
                {activity.hash ? <CopyButton value={activity.hash} label="Copy hash" /> : null}
                {activity.arcscanUrl ? (
                  <a
                    href={activity.arcscanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-payment underline-offset-2 hover:underline"
                  >
                    ArcScan
                  </a>
                ) : null}
              </div>
              <span className="text-sm text-muted-foreground">{activity.time}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
