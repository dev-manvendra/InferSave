import { randomUUID } from "node:crypto";
import { getUpstashRedis } from "@/lib/security/upstash-redis";

const DEFAULT_DAILY_CAP_USD = 5;
const DEFAULT_INPUT_PRICE_PER_MILLION_USD = 0.1;
const DEFAULT_OUTPUT_PRICE_PER_MILLION_USD = 0.4;
const RESERVATION_TTL_SECONDS = 48 * 60 * 60;
const TOKENIZATION_OVERHEAD = 128;

const RESERVE_BUDGET_SCRIPT = `
local used = tonumber(redis.call("GET", KEYS[1]) or "0")
local reservation = redis.call("GET", KEYS[2])
local requested = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])

if reservation then
  return { -1, used, cap - used }
end

if used + requested > cap then
  return { 0, used, cap - used }
end

redis.call("INCRBY", KEYS[1], requested)
redis.call("EXPIRE", KEYS[1], ttl)
redis.call("SET", KEYS[2], requested, "EX", ttl)
return { 1, used + requested, cap - used - requested }
`;

const SETTLE_BUDGET_SCRIPT = `
local reserved = tonumber(redis.call("GET", KEYS[2]))
local used = tonumber(redis.call("GET", KEYS[1]) or "0")
if not reserved then
  return { 0, used }
end

local actual = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local updated = math.max(0, used - reserved + actual)
redis.call("SET", KEYS[1], updated, "EX", ttl)
redis.call("DEL", KEYS[2])
return { 1, updated }
`;

export interface LlmBudgetReservation {
  budgetKey: string;
  reservationKey: string;
  reservedMicroUsd: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  inputPricePerMillionUsd: number;
  outputPricePerMillionUsd: number;
}

export class DailyLlmBudgetExceededError extends Error {
  readonly retryAfterSeconds: number;
  readonly dailyCapUsd: number;

  constructor(retryAfterSeconds: number, dailyCapUsd: number) {
    super("The daily AI spending cap has been reached.");
    this.name = "DailyLlmBudgetExceededError";
    this.retryAfterSeconds = retryAfterSeconds;
    this.dailyCapUsd = dailyCapUsd;
  }
}

export class LlmBudgetServiceUnavailableError extends Error {
  constructor() {
    super("The AI spending budget service is unavailable.");
    this.name = "LlmBudgetServiceUnavailableError";
  }
}

function readPositiveNumber(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new LlmBudgetServiceUnavailableError();
  }
  return value;
}

function secondsUntilUtcReset(now = new Date()): number {
  const nextUtcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  );
  return Math.max(1, Math.ceil((nextUtcMidnight - now.getTime()) / 1_000));
}

function calculateMicroUsd(
  inputTokens: number,
  outputTokens: number,
  inputPricePerMillionUsd: number,
  outputPricePerMillionUsd: number
): number {
  return Math.ceil(
    inputTokens * inputPricePerMillionUsd +
      outputTokens * outputPricePerMillionUsd
  );
}

export async function reserveDailyLlmBudget({
  systemInstruction,
  prompt,
  maxOutputTokens,
}: {
  systemInstruction: string;
  prompt: string;
  maxOutputTokens: number;
}): Promise<LlmBudgetReservation> {
  const dailyCapUsd = readPositiveNumber(
    "LLM_DAILY_SPEND_CAP_USD",
    DEFAULT_DAILY_CAP_USD
  );
  const inputPricePerMillionUsd = readPositiveNumber(
    "LLM_INPUT_USD_PER_1M_TOKENS",
    DEFAULT_INPUT_PRICE_PER_MILLION_USD
  );
  const outputPricePerMillionUsd = readPositiveNumber(
    "LLM_OUTPUT_USD_PER_1M_TOKENS",
    DEFAULT_OUTPUT_PRICE_PER_MILLION_USD
  );

  const promptBytes = new TextEncoder().encode(
    `${systemInstruction}\n${prompt}`
  ).byteLength;
  const maxInputTokens = promptBytes + TOKENIZATION_OVERHEAD;
  const reservedMicroUsd = calculateMicroUsd(
    maxInputTokens,
    maxOutputTokens,
    inputPricePerMillionUsd,
    outputPricePerMillionUsd
  );
  const capMicroUsd = Math.floor(dailyCapUsd * 1_000_000);
  const dayKey = new Date().toISOString().slice(0, 10);
  const budgetKey = `meterline:llm-budget:{${dayKey}}:total`;
  const reservationKey = `meterline:llm-budget:{${dayKey}}:reservation:${randomUUID()}`;

  try {
    const result = await getUpstashRedis().eval<
      [string, string, string],
      [number, number, number]
    >(
      RESERVE_BUDGET_SCRIPT,
      [budgetKey, reservationKey],
      [
        String(reservedMicroUsd),
        String(capMicroUsd),
        String(RESERVATION_TTL_SECONDS),
      ]
    );

    if (result[0] !== 1) {
      if (result[0] === 0) {
        throw new DailyLlmBudgetExceededError(
          secondsUntilUtcReset(),
          dailyCapUsd
        );
      }
      throw new LlmBudgetServiceUnavailableError();
    }
  } catch (error) {
    if (
      error instanceof DailyLlmBudgetExceededError ||
      error instanceof LlmBudgetServiceUnavailableError
    ) {
      throw error;
    }
    throw new LlmBudgetServiceUnavailableError();
  }

  return {
    budgetKey,
    reservationKey,
    reservedMicroUsd,
    maxInputTokens,
    maxOutputTokens,
    inputPricePerMillionUsd,
    outputPricePerMillionUsd,
  };
}

export async function reconcileDailyLlmBudget(
  reservation: LlmBudgetReservation,
  usage?: { promptTokens?: number; candidatesTokens?: number }
): Promise<void> {
  const inputTokens = usage?.promptTokens;
  const outputTokens = usage?.candidatesTokens;
  const hasCompleteUsage =
    typeof inputTokens === "number" &&
    Number.isSafeInteger(inputTokens) &&
    inputTokens >= 0 &&
    typeof outputTokens === "number" &&
    Number.isSafeInteger(outputTokens) &&
    outputTokens >= 0;

  const actualMicroUsd = hasCompleteUsage
    ? calculateMicroUsd(
        inputTokens,
        outputTokens,
        reservation.inputPricePerMillionUsd,
        reservation.outputPricePerMillionUsd
      )
    : reservation.reservedMicroUsd;

  try {
    await getUpstashRedis().eval<[string, string], [number, number]>(
      SETTLE_BUDGET_SCRIPT,
      [reservation.budgetKey, reservation.reservationKey],
      [String(actualMicroUsd), String(RESERVATION_TTL_SECONDS)]
    );
  } catch {
    throw new LlmBudgetServiceUnavailableError();
  }
}

export async function releaseDailyLlmBudget(
  reservation: LlmBudgetReservation
): Promise<void> {
  try {
    await getUpstashRedis().eval<[string, string], [number, number]>(
      SETTLE_BUDGET_SCRIPT,
      [reservation.budgetKey, reservation.reservationKey],
      ["0", String(RESERVATION_TTL_SECONDS)]
    );
  } catch {
    throw new LlmBudgetServiceUnavailableError();
  }
}
