"use client"

import * as React from "react"
import {
  CaretDownIcon,
  CaretUpIcon,
  CheckCircleIcon,
  WifiHighIcon,
  XCircleIcon,
} from "@phosphor-icons/react"

import {
  getConfigStatus,
  getHealth,
  OMNICLAW_REFRESH_EVENT,
} from "@/lib/omniclaw-client"
import { cn } from "@/lib/utils"

type Row = {
  label: string
  value: string
  status: "success" | "muted"
}

export function IntegrationStatusDrawer() {
  const [isOpen, setIsOpen] = React.useState(true)
  const [rows, setRows] = React.useState<Row[]>([
    { label: "OmniClaw SDK installed", value: "checking", status: "muted" },
  ])
  const ToggleIcon = isOpen ? CaretDownIcon : CaretUpIcon

  const loadStatus = React.useCallback(async () => {
    const [health, config] = await Promise.all([getHealth(), getConfigStatus()])

    const supportsPay = Boolean(config.data?.supports?.pay)

    setRows([
      {
        label: "OmniClaw SDK installed",
        value: health.data?.sdk_installed ? "yes" : "no",
        status: health.data?.sdk_installed ? "success" : "muted",
      },
      {
        label: "Circle API key",
        value: config.data?.circle_api_key_present ? "present" : "missing",
        status: config.data?.circle_api_key_present ? "success" : "muted",
      },
      {
        label: "Wallet ID configured",
        value: config.data?.wallet_id_configured ? "yes" : "no",
        status: config.data?.wallet_id_configured ? "success" : "muted",
      },
      {
        label: "Network",
        value: String(config.data?.network || "ARC_TESTNET"),
        status: "success",
      },
      {
        label: "Payment route",
        value: supportsPay ? "available" : "unavailable",
        status: supportsPay ? "success" : "muted",
      },
      {
        label: "AI Provider",
        value: "Gemini / Featherless",
        status: "success",
      },
    ])
  }, [])

  React.useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  React.useEffect(() => {
    const listener = () => {
      void loadStatus()
    }
    window.addEventListener(OMNICLAW_REFRESH_EVENT, listener)
    return () => window.removeEventListener(OMNICLAW_REFRESH_EVENT, listener)
  }, [loadStatus])

  return (
    <section className="border-t border-divider bg-background px-4 py-3">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          <WifiHighIcon size={14} weight="bold" className="text-success" />
          Integration Status
        </span>
        <ToggleIcon size={13} className="text-muted-foreground" />
      </button>

      {isOpen ? (
        <div className="mt-3 border-t border-divider pt-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-foreground">OmniClaw</h3>
            <CheckCircleIcon size={14} weight="fill" className="text-success" />
          </div>
          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="min-w-0 truncate text-muted-foreground">
                  {row.label}
                </span>
                <span className="flex shrink-0 items-center gap-2 font-mono text-foreground">
                  {row.value}
                  <StatusIcon status={row.status} />
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function StatusIcon({ status }: { status: string }) {
  if (status === "success") {
    return <CheckCircleIcon size={13} weight="fill" className="text-success" />
  }

  return <XCircleIcon size={13} className={cn("text-muted-foreground")} />
}