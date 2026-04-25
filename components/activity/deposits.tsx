"use client"

import { ArrowDownIcon } from "@phosphor-icons/react"

import type { DepositActivity } from "@/components/activity/types"
import { CopyButton, StatusDot } from "@/components/shared/shared"

export function Deposits({
  items,
  unavailable,
  unavailableReason,
}: {
  items: DepositActivity[]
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
    return <p className="text-sm text-muted-foreground">No deposit activity yet.</p>
  }

  return (
    <section>
      <div className="flex flex-col gap-3">
        {items.map((activity, index) => (
          <div key={`${activity.hash}-${index}`} className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-1.5">
                <ArrowDownIcon size={14} className="text-payment" />
                <span className="text-foreground">Deposit</span>
                <StatusDot
                  className={activity.status === "completed" ? "bg-success" : "bg-pending"}
                  pulse={activity.status !== "completed"}
                />
              </div>
              <span className="ml-2 flex-none font-mono text-sm text-payment">+{activity.amount} USDC</span>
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
