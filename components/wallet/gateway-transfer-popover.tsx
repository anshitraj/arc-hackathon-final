"use client"

import * as React from "react"
import { ArrowsDownUpIcon } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  deposit,
  emitRefreshEvent,
  getConfigStatus,
  pushSessionActivity,
  withdraw,
} from "@/lib/omniclaw-client"

export function GatewayTransferPopover() {
  const [tab, setTab] = React.useState("deposit")
  const [amount, setAmount] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [supportsTransfer, setSupportsTransfer] = React.useState({
    deposit: false,
    withdraw: false,
  })
  const [message, setMessage] = React.useState<string | null>(null)

  React.useEffect(() => {
    const loadConfig = async () => {
      const config = await getConfigStatus()
      setSupportsTransfer({
        deposit: Boolean(config.data?.supports?.deposit),
        withdraw: Boolean(config.data?.supports?.withdraw),
      })
    }
    void loadConfig()
  }, [])

  const transferSupported = tab === "deposit" ? supportsTransfer.deposit : supportsTransfer.withdraw

  const handleTransfer = async () => {
    if (!amount.trim() || !transferSupported) {
      setMessage("Deposit/withdraw is not exposed by the current OmniClaw SDK adapter.")
      return
    }

    setIsSubmitting(true)
    setMessage(null)

    const response =
      tab === "deposit" ? await deposit(amount.trim()) : await withdraw(amount.trim())

    if (!response.ok) {
      setMessage(response.error || "Transfer failed")
      setIsSubmitting(false)
      return
    }

    pushSessionActivity({
      kind: tab === "deposit" ? "deposit" : "withdrawal",
      service: tab === "deposit" ? "Gateway Deposit" : "Gateway Withdrawal",
      amount: amount.trim(),
      hash: String((response.data?.tx_hash as string | undefined) || "") || null,
      status: "completed",
      timestamp: new Date().toISOString(),
    })

    emitRefreshEvent()
    setMessage(`${tab === "deposit" ? "Deposit" : "Withdraw"} submitted.`)
    setAmount("")
    setIsSubmitting(false)
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full text-muted-foreground hover:bg-card hover:text-foreground"
          />
        }
      >
        <ArrowsDownUpIcon size={16} weight="bold" />
        <span className="sr-only">Open gateway transfer</span>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="center"
        sideOffset={10}
        className="w-60 gap-3 border border-divider bg-card p-0 text-foreground"
      >
        <Tabs value={tab} onValueChange={setTab} className="gap-0">
          <TabsList
            variant="line"
            className="grid h-9 w-full grid-cols-2 border-b border-divider"
          >
            <TabsTrigger value="deposit">Deposit</TabsTrigger>
            <TabsTrigger value="withdraw">Withdraw</TabsTrigger>
          </TabsList>
          <div className="space-y-2.5 p-3">
            <div className="flex items-center gap-2">
              <Input
                placeholder="0.00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="h-8 flex-1 border-divider bg-background font-mono text-foreground focus-visible:border-primary"
              />
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting || !transferSupported}
                onClick={handleTransfer}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {tab === "deposit" ? "Deposit" : "Withdraw"}
              </Button>
            </div>
            <p className="text-center text-[10px] leading-relaxed text-muted-foreground">
              {tab === "deposit" ? "EOA -> Gateway" : "Gateway -> Circle"}
            </p>
            {!transferSupported ? (
              <p className="text-center text-[10px] text-muted-foreground">
                Deposit/withdraw is not exposed by the current OmniClaw SDK adapter.
              </p>
            ) : null}
            {message ? (
              <p className="text-center text-[10px] text-muted-foreground">{message}</p>
            ) : null}
          </div>
        </Tabs>
      </PopoverContent>
    </Popover>
  )
}