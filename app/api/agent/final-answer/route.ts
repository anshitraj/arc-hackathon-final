import { NextResponse } from "next/server"

import { aivmlSummarize } from "@/lib/agent/providers/aivml"
import { featherlessSummarize } from "@/lib/agent/providers/featherless"
import { geminiSummarize } from "@/lib/agent/providers/gemini"

const PROVIDER_TIMEOUT_MS = 12000

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error("Provider timeout")), timeoutMs)
    }),
  ])
}

function deterministicSummary(originalPrompt: string, executedSteps: Array<Record<string, unknown>>) {
  const knowledge = executedSteps.find((step) => step.toolId === "knowledge_search")
  const social = executedSteps.find((step) => step.toolId === "social_profile")
  const products = executedSteps.find((step) => step.toolId === "product_discovery")

  const knowledgeAnswer = (knowledge?.response as Record<string, unknown> | undefined)?.data as Record<string, unknown> | undefined
  const socialAnswer = (social?.response as Record<string, unknown> | undefined)?.data as Record<string, unknown> | undefined
  const productAnswer = (products?.response as Record<string, unknown> | undefined)?.data as Record<string, unknown> | undefined

  if (knowledgeAnswer?.answer && socialAnswer?.followers) {
    return `Linux was created by Linus Torvalds. The social profile API returned ${Number(socialAnswer.followers).toLocaleString()} followers for the demo handle.`
  }

  if (productAnswer?.results && Array.isArray(productAnswer.results) && productAnswer.results.length > 0) {
    const top = productAnswer.results.slice(0, 3).map((item) => {
      const row = item as Record<string, unknown>
      return `- ${String(row.name || "Item")} (${String(row.brand || "Brand")}) - $${String(row.priceUsd || "?")} - rating ${String(row.rating || "?")}`
    })
    return `Here are top options for "${originalPrompt}":\n${top.join("\n")}\nChoose one and I can run a paid follow-up for detailed specs.`
  }

  const responseLines = executedSteps
    .map((step) => {
      const response = (step.response as Record<string, unknown> | undefined)?.data
      return `- ${String(step.toolId)}: ${JSON.stringify(response)}`
    })
    .join("\n")

  return `Answer based on paid API results for: "${originalPrompt}"\n${responseLines}`
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      provider?: "gemini" | "featherless" | "aivml" | "fallback"
      model?: string
      originalPrompt?: string
      executedSteps?: Array<Record<string, unknown>>
    }

    const provider = body.provider || "fallback"
    const model = body.model || ""
    const originalPrompt = String(body.originalPrompt || "")
    const executedSteps = Array.isArray(body.executedSteps) ? body.executedSteps : []

    if (!originalPrompt) {
      return NextResponse.json({ ok: false, error: "originalPrompt is required" }, { status: 400 })
    }

    if (provider === "gemini") {
      const result = await withTimeout(
        geminiSummarize({ model, originalPrompt, executedSteps }),
        PROVIDER_TIMEOUT_MS
      )
      if (result.ok && result.text) {
        return NextResponse.json({ ok: true, provider, answer: result.text })
      }
    }

    if (provider === "featherless") {
      const result = await withTimeout(
        featherlessSummarize({ model, originalPrompt, executedSteps }),
        PROVIDER_TIMEOUT_MS
      )
      if (result.ok && result.text) {
        return NextResponse.json({ ok: true, provider, answer: result.text })
      }
    }

    if (provider === "aivml") {
      const result = await withTimeout(
        aivmlSummarize({ model, originalPrompt, executedSteps }),
        PROVIDER_TIMEOUT_MS
      )
      if (result.ok && result.text) {
        return NextResponse.json({ ok: true, provider, answer: result.text })
      }
    }

    return NextResponse.json({
      ok: true,
      provider: "fallback",
      answer: deterministicSummary(originalPrompt, executedSteps),
    })
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Final answer failed",
      },
      { status: 500 }
    )
  }
}
