import type { ExecutionStep, SkillData } from "@/components/chat/types"

export const endpoints = ["Auto", "Knowledge", "Social", "Weather", "Market", "Code/Docs"]

export const skillData: SkillData[] = [
  {
    skill: "knowledge-social",
    label: "Knowledge",
    suggestions: [
      "Who created Linux and how many Twitter followers do they have?",
      "Who created Linux?",
    ],
  },
  {
    skill: "weather",
    label: "Weather",
    suggestions: ["What is the weather in Delhi?", "Weather in Bengaluru"],
  },
  {
    skill: "market",
    label: "Market",
    suggestions: ["Get market data for USDC", "Token price for ETH"],
  },
  {
    skill: "docs",
    label: "Code/Docs",
    suggestions: ["Find docs for x402", "Code docs for Omniclaw pay method"],
  },
]

export const getSuggestionsForEndpoint = (endpoint: string) => {
  if (endpoint === "Auto") {
    return [
      "Who created Linux and how many Twitter followers do they have?",
      "What is the weather in Delhi?",
      "Get market data for USDC",
      "Find docs for x402",
      "pay for app.stripe.com",
      "What can you do?",
    ]
  }

  return (
    skillData.find((skill) => skill.label === endpoint)?.suggestions ??
    skillData.flatMap((skill) => skill.suggestions.slice(0, 1))
  )
}

export const executionSteps: ExecutionStep[] = [
  {
    id: 1,
    name: "Planning",
    detail: "AI is creating the API workflow plan.",
    status: "completed",
  },
  {
    id: 2,
    name: "Inspect",
    detail: "OmniClaw inspects endpoint and policy route.",
    status: "active",
  },
  {
    id: 3,
    name: "Payment",
    detail: "OmniClaw executes payment only after approval.",
    status: "pending",
  },
]
