"use client"

import * as React from "react"
import {
  ArrowsSplitIcon,
  BrainIcon,
  CheckCircleIcon,
  CircleIcon,
  PaperPlaneRightIcon,
  ShuffleIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"

import { endpoints, getSuggestionsForEndpoint } from "@/components/chat/chat-data"
import type { ChatMessage, TraceStep, TraceStepStatus, TraceSubStep } from "@/components/chat/types"
import { Button } from "@/components/ui/button"
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtItem,
  ChainOfThoughtStep,
  ChainOfThoughtTrigger,
} from "@/components/ui/chain-of-thought"
import {
  ChatContainerContent,
  ChatContainerRoot,
  ChatContainerScrollAnchor,
} from "@/components/ui/chat-container"
import { Loader } from "@/components/ui/loader"
import { Message, MessageContent } from "@/components/ui/message"
import {
  PromptInput,
  PromptInputAction,
  PromptInputActions,
  PromptInputTextarea,
} from "@/components/ui/prompt-input"
import { PromptSuggestion } from "@/components/ui/prompt-suggestion"
import { ScrollButton } from "@/components/ui/scroll-button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tool, type ToolPart } from "@/components/ui/tool"
import {
  executeAgentPlan,
  getAgentModels,
  getAgentPlan,
  getFinalAnswer,
  type ModelGroup,
  type ProviderOption,
} from "@/lib/agent/client"
import type { AgentPlan } from "@/lib/agent/types"
import { emitRefreshEvent, pushSessionActivity, resolveTxHash } from "@/lib/omniclaw-client"
import { cn } from "@/lib/utils"

const createId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`

type PlanState = {
  plan: AgentPlan
  model: string
  provider: ProviderOption
}

const traceTitles = [
  "AI Planning",
  "Waiting for Confirmation",
  "OmniClaw Execution",
  "Final Answer",
]

const createInitialSteps = (): TraceStep[] =>
  traceTitles.map((title, index) => ({
    id: index + 1,
    title,
    subtitle: "",
    activityLog: [],
    status: "pending",
    subSteps: index + 1 === 3 ? [] : undefined,
  }))

function updateStep(steps: TraceStep[], id: number, patch: Partial<TraceStep>) {
  return steps.map((step) => {
    if (step.id !== id) return step

    const subtitle = patch.subtitle ?? step.subtitle
    const shouldAppend = patch.subtitle !== undefined && patch.subtitle !== step.subtitle

    return {
      ...step,
      ...patch,
      activityLog: shouldAppend ? [...step.activityLog, subtitle] : (patch.activityLog ?? step.activityLog),
    }
  })
}

function toToolPart(subStep: TraceSubStep): ToolPart {
  const stateByStatus: Record<TraceStepStatus, ToolPart["state"]> = {
    pending: "input-available",
    active: "input-streaming",
    completed: "output-available",
    failed: "output-error",
  }

  return {
    type: subStep.toolName,
    route: subStep.route,
    state: stateByStatus[subStep.status],
    input: subStep.input,
    output: subStep.output,
    errorText: subStep.status === "failed" ? "Step failed." : undefined,
  }
}

function AgentExecutionTrace({ steps }: { steps: TraceStep[] }) {
  const visibleSteps = steps.filter((step) => step.status !== "pending")

  return (
    <section className="w-full max-w-xl rounded-lg border border-divider bg-card p-4 text-card-foreground">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-medium text-foreground">Execution Timeline</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            AI plans the API workflow. OmniClaw governs the money.
          </p>
        </div>
      </div>

      <ChainOfThought>
        {visibleSteps.map((step, index) => (
          <TraceStepView key={step.id} step={step} isLast={index === visibleSteps.length - 1} />
        ))}
      </ChainOfThought>
    </section>
  )
}

function TraceStepView({ step, isLast }: { step: TraceStep; isLast?: boolean }) {
  const isActive = step.status === "active"
  const isFailed = step.status === "failed"
  const activityLog = isActive ? [] : step.activityLog

  return (
    <ChainOfThoughtStep open isLast={isLast}>
      <ChainOfThoughtTrigger
        leftIcon={
          isFailed ? (
            <WarningCircleIcon size={14} weight="fill" />
          ) : step.status === "completed" ? (
            <CheckCircleIcon size={14} weight="fill" />
          ) : (
            <CircleIcon size={10} weight={isActive ? "fill" : "regular"} />
          )
        }
        swapIconOnHover={false}
        className={cn("w-full justify-between", {
          "text-zinc-100": isActive,
          "text-zinc-300": step.status === "completed",
          "text-risk": isFailed,
        })}
      >
        <span className="flex w-full min-w-0 flex-col">
          <span>{step.title}</span>
          {isActive && step.subtitle ? (
            <Loader variant="text-shimmer" size="sm" text={step.subtitle} className="mt-1" />
          ) : null}
        </span>
      </ChainOfThoughtTrigger>
      <ChainOfThoughtContent>
        {activityLog.length > 0 || step.subSteps?.length ? (
          <div className="space-y-3">
            {activityLog.map((item, index) => (
              <ChainOfThoughtItem key={`${item}-${index}`} className="text-sm">
                {item}
              </ChainOfThoughtItem>
            ))}
            {step.subSteps?.map((subStep) => (
              <Tool key={subStep.id} toolPart={toToolPart(subStep)} defaultOpen={false} />
            ))}
          </div>
        ) : null}
      </ChainOfThoughtContent>
    </ChainOfThoughtStep>
  )
}

function PlanCard({
  planState,
  onConfirm,
  onCancel,
  disabled,
}: {
  planState: PlanState
  onConfirm: () => void
  onCancel: () => void
  disabled: boolean
}) {
  const { plan, model, provider } = planState

  if (!plan.steps.length) {
    return (
      <div className="w-full max-w-xl rounded-xl border border-divider bg-card p-4">
        <p className="text-sm text-muted-foreground">{plan.message}</p>
      </div>
    )
  }

  return (
    <div className="w-full max-w-xl rounded-xl border border-divider bg-card p-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">Agent Plan</p>
        <p className="text-xs text-muted-foreground">
          Provider: {provider} | Model: {model}
        </p>
        <p className="text-sm text-muted-foreground">{plan.summary}</p>
      </div>
      <div className="mt-3 space-y-2">
        {plan.steps.map((step) => (
          <div key={step.id} className="rounded-lg border border-divider bg-background/30 p-3 text-sm">
            <p className="font-medium text-foreground">{step.toolName}</p>
            <p className="text-muted-foreground">{step.reason}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {step.endpoint} | {step.estimatedCostUSDC} USDC
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 font-mono text-sm text-payment">Total estimated: {plan.totalEstimatedCostUSDC} USDC</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={onConfirm} disabled={disabled} className="bg-primary text-primary-foreground">
          Confirm and run
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={disabled}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/**
 * Detect if the user is selecting a previously-displayed product by position.
 * Returns a 0-based index if matched, or -1 if not a selection.
 */
function parseSelectionIndex(text: string): number {
  const t = text.toLowerCase().trim()
  const ordinalMap: Record<string, number> = {
    first: 0, "1st": 0, one: 0, "#1": 0,
    second: 0 + 1, "2nd": 1, two: 1, "#2": 1,
    third: 2, "3rd": 2, three: 2, "#3": 2,
    fourth: 3, "4th": 3, four: 3, "#4": 3,
    fifth: 4, "5th": 4, five: 4, "#5": 4,
  }
  // Check for patterns like "buy the 1st one", "get me second", "order #2"
  const selectionVerbs = ["buy", "purchase", "order", "get", "select", "choose", "pick", "i want", "i'll take", "go with"]
  const hasSelectionVerb = selectionVerbs.some((verb) => t.includes(verb))
  if (!hasSelectionVerb) return -1

  for (const [key, index] of Object.entries(ordinalMap)) {
    if (t.includes(key)) return index
  }
  // Check for plain digit like "buy 1", "get 2"
  const digitMatch = t.match(/\b(\d)\b/)
  if (digitMatch) {
    const n = Number.parseInt(digitMatch[1], 10)
    if (n >= 1 && n <= 10) return n - 1
  }
  return -1
}

export function ChatWindow() {
  const [selectedProvider, setSelectedProvider] = React.useState<ProviderOption>("auto")
  const [selectedModel, setSelectedModel] = React.useState("")
  const [selectedEndpoint, setSelectedEndpoint] = React.useState("Auto")
  const [modelGroups, setModelGroups] = React.useState<ModelGroup[]>([])
  const [input, setInput] = React.useState("")
  const [messages, setMessages] = React.useState<ChatMessage[]>([])
  const [isProcessing, setIsProcessing] = React.useState(false)
  const [steps, setSteps] = React.useState<TraceStep[]>(createInitialSteps)
  const [planState, setPlanState] = React.useState<PlanState | null>(null)
  const [deferredAnswerId, setDeferredAnswerId] = React.useState<string | null>(null)

  // Track the last product results so "buy 1st one" references work
  const lastProductResultsRef = React.useRef<Array<Record<string, unknown>> | null>(null)

  const suggestions = React.useMemo(() => getSuggestionsForEndpoint(selectedEndpoint), [selectedEndpoint])
  const hasTrace = steps.some((step) => step.status !== "pending")
  const sessionTitle = messages[0]?.content ? messages[0].content.slice(0, 44) : "New OmniClaw session"
  const deferredAnswer = React.useMemo(
    () => (deferredAnswerId ? messages.find((message) => message.id === deferredAnswerId) || null : null),
    [messages, deferredAnswerId]
  )
  const visibleMessages = React.useMemo(
    () => (deferredAnswerId ? messages.filter((message) => message.id !== deferredAnswerId) : messages),
    [messages, deferredAnswerId]
  )

  const totalPaid = React.useMemo(() => {
    const execution = steps[2]?.subSteps || []
    const paid = execution
      .map((sub) => Number.parseFloat(String(sub.output?.paymentAmount || "0")))
      .filter((amount) => Number.isFinite(amount))
      .reduce((sum, value) => sum + value, 0)
    return paid.toFixed(4)
  }, [steps])

  const apiCalls = steps[2]?.subSteps?.length || 0

  React.useEffect(() => {
    const loadModels = async () => {
      const result = await getAgentModels()
      if (result.ok) {
        setModelGroups(result.groups)
        const firstModel = result.groups.flatMap((group) => group.models).find((model) => model.enabled)
        setSelectedModel(firstModel?.id || result.groups.flatMap((group) => group.models)[0]?.id || "")
      }
    }
    void loadModels()
  }, [])

  const submitPrompt = React.useCallback(async () => {
    const prompt = input.trim()
    if (!prompt || isProcessing) return

    setMessages((current) => [...current, { id: createId("user"), role: "user", content: prompt }])
    setInput("")
    setIsProcessing(true)
    setPlanState(null)
    setDeferredAnswerId(null)
    setSteps(createInitialSteps())

    // --- Selection interception: detect "buy 1st one" style messages ---
    const selectionIdx = parseSelectionIndex(prompt)
    const prevProducts = lastProductResultsRef.current
    if (selectionIdx >= 0 && prevProducts && selectionIdx < prevProducts.length) {
      const selected = prevProducts[selectionIdx]
      const productName = String(selected.name || "Selected Product")
      const productPrice = Number(selected.priceUsd || 5)
      const buyUrl = String(selected.buyUrl || "https://demo.store/products/selected")

      // Build a synthetic plan for purchasing the selected product
      const purchasePlan: AgentPlan = {
        ok: true,
        provider: "fallback",
        originalPrompt: prompt,
        summary: `Purchase: ${productName}`,
        steps: [
          {
            id: "step_1",
            toolId: "product_discovery",
            toolName: "Product Purchase",
            reason: `User selected "${productName}" ($${productPrice.toFixed(2)}) from previous results.`,
            endpoint: "http://localhost:8090/api/products",
            estimatedCostUSDC: productPrice.toFixed(4),
            input: { q: productName },
          },
        ],
        totalEstimatedCostUSDC: productPrice.toFixed(4),
        requiresUserConfirmation: true,
        message: `Purchase **${productName}** for **$${productPrice.toFixed(2)} USDC**?\n\nThis will execute an on-chain payment and provide a verifiable proof of purchase.\n\n🔗 Product: ${buyUrl}`,
      }

      setSteps((current) => updateStep(current, 1, { status: "completed", subtitle: `Selected: ${productName}` }))
      setSteps((current) => updateStep(current, 2, { status: "active", subtitle: "Waiting for your confirmation." }))
      setPlanState({ plan: purchasePlan, model: selectedModel, provider: selectedProvider })
      setIsProcessing(false)
      return
    }

    setSteps((current) => updateStep(current, 1, { status: "active", subtitle: "AI is planning tool workflow..." }))

    const plan = await getAgentPlan({
      provider: selectedProvider,
      model: selectedModel,
      prompt,
    })

    if (!plan.ok) {
      setSteps((current) => updateStep(current, 1, { status: "failed", subtitle: "Planning failed." }))
      setMessages((current) => [
        ...current,
        {
          id: createId("assistant"),
          role: "assistant",
          content: plan.message || "Planning failed. Please try again.",
        },
      ])
      setPlanState(null)
      setDeferredAnswerId(null)
      setIsProcessing(false)
      return
    }

    setSteps((current) => updateStep(current, 1, { status: "completed", subtitle: "Plan generated." }))
    setSteps((current) => updateStep(current, 2, { status: "active", subtitle: "Waiting for your confirmation." }))

    setPlanState({ plan, model: selectedModel, provider: selectedProvider })

    if (!plan.steps.length) {
      setMessages((current) => [
        ...current,
        {
          id: createId("assistant"),
          role: "assistant",
          content: plan.message,
        },
      ])
      setSteps(createInitialSteps())
      setPlanState(null)
      setDeferredAnswerId(null)
      setIsProcessing(false)
    } else {
      setIsProcessing(false)
    }
  }, [input, isProcessing, selectedModel, selectedProvider])

  const confirmPlan = React.useCallback(async () => {
    if (!planState) return

    setIsProcessing(true)
    setSteps((current) => updateStep(current, 2, { status: "completed", subtitle: "User confirmed execution." }))
    setSteps((current) => updateStep(current, 3, { status: "active", subtitle: "Running inspect -> policy -> pay -> response." }))

    const execution = await executeAgentPlan({ plan: planState.plan, confirmed: true })

    if (!execution.ok || !execution.steps) {
      setSteps((current) => updateStep(current, 3, { status: "failed", subtitle: execution.error || "Execution failed." }))
      setMessages((current) => [
        ...current,
        {
          id: createId("assistant"),
          role: "assistant",
          content: execution.error || "Execution failed. OmniClaw payment was not completed.",
        },
      ])
      setIsProcessing(false)
      setPlanState(null)
      setDeferredAnswerId(null)
      return
    }

    const subSteps: TraceSubStep[] = []
    const paymentProofLines: string[] = []

    for (const step of execution.steps) {
      const inspect = (step.inspect as Record<string, unknown>) || {}
      const payment = (step.payment as Record<string, unknown>) || {}
      const response = (step.response as Record<string, unknown>) || {}
      const toolId = String(step.toolId || "tool")

      subSteps.push({
        id: createId("inspect"),
        type: "tool",
        toolName: "inspect",
        route: "/api/omniclaw/inspect",
        status: inspect.ok ? "completed" : "failed",
        input: { toolId },
        output: inspect,
      })

      subSteps.push({
        id: createId("pay"),
        type: "tool",
        toolName: "pay",
        route: "/api/omniclaw/pay",
        status: payment.ok ? "completed" : "failed",
        input: { toolId },
        output: {
          ...payment,
          paymentAmount: payment?.data && typeof payment.data === "object"
            ? String((payment.data as Record<string, unknown>).amount || "0")
            : "0",
          paymentMethod:
            payment?.data && typeof payment.data === "object"
              ? String((payment.data as Record<string, unknown>).payment_method || "")
              : "",
          txHash:
            payment?.data && typeof payment.data === "object"
              ? String((payment.data as Record<string, unknown>).tx_hash || "")
              : "",
          arcscanUrl:
            payment?.data && typeof payment.data === "object"
              ? String((payment.data as Record<string, unknown>).arcscan_url || "")
              : "",
          serviceResponse: response,
        },
      })

      if (payment.ok) {
        const paymentData = (payment.data as Record<string, unknown> | undefined) || {}
        const txHash = (paymentData.tx_hash as string | undefined) || null
        const arcscanUrl = (paymentData.arcscan_url as string | undefined) || null
        const label = String(paymentData.label || "Payment")
        const endpoint = String(paymentData.endpoint || toolId)

        if (txHash) {
          paymentProofLines.push(
            `- ${endpoint}: ${label} | tx ${txHash}${arcscanUrl ? ` | ArcScan: ${arcscanUrl}` : ""}`
          )
        } else {
          const transactionId = (paymentData.transaction_id as string | undefined) || null
          if (transactionId) {
            paymentProofLines.push(
              `- ${endpoint}: ${label} | Circle tx id ${transactionId} (onchain confirmation pending)`
            )
          } else {
            paymentProofLines.push(
              `- ${endpoint}: ${label} | no onchain tx hash returned by OmniClaw`
            )
          }
        }

        // Only add immediate activity row when we have on-chain proof.
        // Otherwise the backend history will populate once tx hash is indexed.
        if (txHash) {
          pushSessionActivity({
            kind: "payment",
            service: endpoint,
            amount: String(paymentData.amount || "0"),
            hash: txHash,
            status: "completed",
            timestamp: new Date().toISOString(),
          })
        }
      }
    }

    // Background polling for pending proof tx hashes
    const pendingProofs: Array<{ transactionId: string; endpoint: string; amount: string }> = []
    for (const step of execution.steps) {
      const payment = (step.payment as Record<string, unknown>) || {}
      if (payment.ok) {
        const paymentData = (payment.data as Record<string, unknown> | undefined) || {}
        const txHash = (paymentData.tx_hash as string | undefined) || null
        const transactionId = (paymentData.transaction_id as string | undefined) || null
        if (!txHash && transactionId) {
          pendingProofs.push({
            transactionId,
            endpoint: String(paymentData.endpoint || step.toolId || ""),
            amount: String(paymentData.amount || "0"),
          })
        }
      }
    }

    if (pendingProofs.length > 0) {
      // Fire-and-forget background resolution
      void (async () => {
        for (const pending of pendingProofs) {
          for (let attempt = 0; attempt < 10; attempt++) {
            await new Promise((r) => setTimeout(r, 3000))
            try {
              const result = await resolveTxHash(pending.transactionId)
              if (result.ok && result.data.tx_hash) {
                pushSessionActivity({
                  kind: "payment",
                  service: pending.endpoint,
                  amount: pending.amount,
                  hash: result.data.tx_hash,
                  status: "completed",
                  timestamp: new Date().toISOString(),
                })
                emitRefreshEvent()
                break
              }
            } catch {
              // continue polling
            }
          }
        }
      })()
    }

    // Capture product results so user can reference them by number later
    for (const step of execution.steps) {
      const response = (step.response as Record<string, unknown>) || {}
      const responseData = (response.data as Record<string, unknown> | undefined) || {}
      const results = responseData.results as Array<Record<string, unknown>> | undefined
      if (Array.isArray(results) && results.length > 0) {
        lastProductResultsRef.current = results
      }
    }

    emitRefreshEvent()

    setSteps((current) =>
      updateStep(current, 3, {
        status: "completed",
        subtitle: `Executed ${execution.steps?.length || 0} step(s).`,
        subSteps,
      })
    )

    setSteps((current) => updateStep(current, 4, { status: "active", subtitle: "Generating final answer..." }))

    let answerText = "Final answer generation failed."
    try {
      const finalAnswer = await getFinalAnswer({
        provider: planState.plan.provider,
        model: planState.model,
        originalPrompt: planState.plan.originalPrompt,
        executedSteps: execution.steps,
      })

      answerText = finalAnswer.ok
        ? `${finalAnswer.answer}\n\nTotal paid: ${execution.totalPaidUSDC || "0.0000"} USDC.\n\nPayment proof:\n${paymentProofLines.length ? paymentProofLines.join("\n") : "- No successful payment proof returned."}`
        : `I couldn't generate the final summary from the provider in time, so here is the payment outcome.\n\nTotal paid: ${execution.totalPaidUSDC || "0.0000"} USDC.\n\nPayment proof:\n${paymentProofLines.length ? paymentProofLines.join("\n") : "- No successful payment proof returned."}`
    } catch {
      answerText = `I couldn't generate the final summary from the provider in time, so here is the payment outcome.\n\nTotal paid: ${execution.totalPaidUSDC || "0.0000"} USDC.\n\nPayment proof:\n${paymentProofLines.length ? paymentProofLines.join("\n") : "- No successful payment proof returned."}`
    } finally {
      const answerId = createId("assistant")
      setSteps((current) => updateStep(current, 4, { status: "completed", subtitle: "Final answer ready." }))
      setMessages((current) => [
        ...current,
        {
          id: answerId,
          role: "assistant",
          content: answerText,
        },
      ])
      setDeferredAnswerId(answerId)
      setPlanState(null)
      setIsProcessing(false)
    }
  }, [planState])

  const cancelPlan = React.useCallback(() => {
    if (!planState) return
    setMessages((current) => [
      ...current,
      {
        id: createId("assistant"),
        role: "assistant",
        content: "Plan canceled. No payment executed.",
      },
    ])
    setSteps((current) => updateStep(current, 2, { status: "failed", subtitle: "Execution canceled by user." }))
    setPlanState(null)
    setDeferredAnswerId(null)
  }, [planState])

  const RouteIcon = selectedEndpoint === "Auto" ? ShuffleIcon : ArrowsSplitIcon

  return (
    <main className="relative flex h-full min-w-0 flex-1 flex-col bg-background">
      <div className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-divider px-6">
        <h2 className="truncate font-medium text-foreground">{sessionTitle}</h2>
        <p className="shrink-0 text-sm text-muted-foreground">
          Paid: <span className="font-mono text-payment">{totalPaid} USDC</span> |{" "}
          <span className="font-mono text-foreground">{apiCalls} API steps</span>
        </p>
      </div>

      <ChatContainerRoot className="min-h-0 flex-1">
        <ChatContainerContent className="space-y-6 px-6 py-6 pb-56">
          {messages.length === 0 ? (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-end gap-4 py-10">
              <div>
                <h3 className="text-lg font-medium text-foreground">What should the agent do?</h3>
                <p className="mt-2 max-w-xl text-muted-foreground">
                  AI plans the API workflow. OmniClaw governs the money.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <PromptSuggestion
                    key={suggestion}
                    size="sm"
                    variant="outline"
                    onClick={() => setInput(suggestion)}
                    className="h-auto max-w-full justify-start rounded-lg border-divider bg-card px-3 py-2 text-left text-sm whitespace-normal text-muted-foreground hover:text-foreground"
                  >
                    {suggestion}
                  </PromptSuggestion>
                ))}
              </div>
            </div>
          ) : null}

          {visibleMessages.map((message) => (
            <Message
              key={message.id}
              className={cn("w-full", {
                "justify-end": message.role === "user",
                "justify-start": message.role === "assistant",
              })}
            >
              <MessageContent
                markdown={message.role === "assistant"}
                className={cn(
                  "max-w-[82%] rounded-2xl px-4 py-3 leading-relaxed shadow-sm",
                  message.role === "user"
                    ? "rounded-tr-md bg-primary text-primary-foreground"
                    : "rounded-tl-md bg-card text-card-foreground"
                )}
              >
                {message.content}
              </MessageContent>
            </Message>
          ))}

          {hasTrace ? (
            <div className="flex justify-start">
              <AgentExecutionTrace steps={steps} />
            </div>
          ) : null}

          {deferredAnswer ? (
            <Message className="w-full justify-start">
              <MessageContent
                markdown
                className="max-w-[82%] rounded-2xl rounded-tl-md bg-card px-4 py-3 leading-relaxed text-card-foreground shadow-sm"
              >
                {deferredAnswer.content}
              </MessageContent>
            </Message>
          ) : null}

          {planState ? (
            <div className="flex justify-start">
              <PlanCard planState={planState} onConfirm={confirmPlan} onCancel={cancelPlan} disabled={isProcessing} />
            </div>
          ) : null}

          <ChatContainerScrollAnchor />
        </ChatContainerContent>
        <div className="pointer-events-none absolute inset-x-0 bottom-44 flex justify-center">
          <ScrollButton
            variant="outline"
            size="icon"
            className="pointer-events-auto border-divider bg-card text-foreground shadow-lg"
          />
        </div>
      </ChatContainerRoot>

      <div className="absolute inset-x-0 bottom-0 border-t border-divider bg-background p-4">
        <div className="mx-auto max-w-3xl">
          <PromptInput
            value={input}
            onValueChange={setInput}
            onSubmit={() => {
              void submitPrompt()
            }}
            disabled={isProcessing || Boolean(planState)}
            maxHeight={220}
            className="min-h-31 gap-3 rounded-3xl border-foreground/10 bg-background p-4 shadow-lg ring-0 focus-within:border-primary"
          >
            <PromptInputTextarea
              placeholder="Ask a task. Example: Who created Linux and how many Twitter followers do they have?"
              className="min-h-16 bg-transparent px-0 py-0 text-foreground placeholder:text-muted-foreground dark:bg-transparent"
            />
            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <PromptInputActions className="min-w-0">
                <Select
                  value={selectedEndpoint}
                  onValueChange={(value) => value && setSelectedEndpoint(value)}
                  disabled={isProcessing}
                >
                  <PromptInputAction tooltip="Domain focus">
                    <SelectTrigger
                      size="sm"
                      className="max-w-47.5 border-0 bg-transparent font-mono text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground"
                    >
                      <RouteIcon size={14} className="text-route" />
                      <SelectValue />
                    </SelectTrigger>
                  </PromptInputAction>
                  <SelectContent side="top" align="start" className="w-52 border border-divider bg-card text-foreground">
                    {endpoints.map((endpoint) => (
                      <SelectItem key={endpoint} value={endpoint}>
                        {endpoint}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={selectedProvider}
                  onValueChange={(value) => setSelectedProvider(value as ProviderOption)}
                  disabled={isProcessing}
                >
                  <PromptInputAction tooltip="Provider">
                    <SelectTrigger
                      size="sm"
                      className="max-w-47.5 border-0 bg-transparent font-mono text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground"
                    >
                      <BrainIcon size={14} className="text-route" />
                      <SelectValue />
                    </SelectTrigger>
                  </PromptInputAction>
                  <SelectContent side="top" align="start" className="w-44 border border-divider bg-card text-foreground">
                    <SelectItem value="auto">auto</SelectItem>
                    <SelectItem value="gemini">gemini</SelectItem>
                    <SelectItem value="featherless">featherless</SelectItem>
                    <SelectItem value="aivml">aivml</SelectItem>
                  </SelectContent>
                </Select>
              </PromptInputActions>

              <PromptInputActions className="justify-end">
                <Select
                  value={selectedModel}
                  onValueChange={(value) => {
                    if (value) setSelectedModel(value)
                  }}
                  disabled={isProcessing}
                >
                  <PromptInputAction tooltip="Model">
                    <SelectTrigger
                      size="sm"
                      className="max-w-52 border-0 bg-transparent font-mono text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground"
                    >
                      <BrainIcon size={14} className="text-route" />
                      <SelectValue />
                    </SelectTrigger>
                  </PromptInputAction>
                  <SelectContent side="top" align="end" className="w-64 border border-divider bg-card text-foreground">
                    {modelGroups.map((group) => (
                      <SelectGroup key={group.provider}>
                        <SelectLabel className="text-sm tracking-widest text-muted-foreground uppercase">
                          {group.provider}
                        </SelectLabel>
                        {group.models.map((model) => (
                          <SelectItem key={model.id} value={model.id} disabled={!model.enabled}>
                            {model.label} {!model.enabled ? "(missing key)" : ""}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>

                <PromptInputAction tooltip="Plan">
                  <Button
                    type="button"
                    disabled={!input.trim() || isProcessing || Boolean(planState)}
                    size="icon"
                    onClick={() => {
                      void submitPrompt()
                    }}
                    className="bg-primary text-primary-foreground"
                  >
                    <PaperPlaneRightIcon size={16} weight="bold" />
                    <span className="sr-only">Plan task</span>
                  </Button>
                </PromptInputAction>
              </PromptInputActions>
            </div>
          </PromptInput>
          <p className="mt-3 text-center text-sm text-muted-foreground">
            AI plans the API workflow. OmniClaw governs the money.
          </p>
        </div>
      </div>
    </main>
  )
}
