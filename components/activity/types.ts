export type ApiPayment = {
  service: string
  amount: string
  hash: string | null
  arcscanUrl?: string | null
  time: string
  timestamp?: string
  status: "completed" | "pending"
}

export type DepositActivity = ApiPayment

export type WithdrawalActivity = ApiPayment
