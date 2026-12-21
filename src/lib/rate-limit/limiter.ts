import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { ipAddress } from "@vercel/functions";
import { Ratelimit } from "@upstash/ratelimit";
import {
  getUpstashRedis,
  UpstashConfigurationError,
} from "@/lib/security/upstash-redis";

export type RateLimitScope = "intake" | "leads";

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
}

interface RateLimitPolicy {
  requests: number;
  window: "1 m" | "1 h";
}

const policies: Record<RateLimitScope, RateLimitPolicy> = {
  intake: { requests: 10, window: "1 m" },
  leads: { requests: 5, window: "1 h" },
};

const limiters = new Map<RateLimitScope, Ratelimit>();

export class RateLimitServiceUnavailableError extends Error {
  readonly code:
    | "RATE_LIMITING_NOT_CONFIGURED"
    | "RATE_LIMITING_AUTH_FAILED"
    | "RATE_LIMITING_UNAVAILABLE"
    | "TRUSTED_IP_UNAVAILABLE";

  constructor(
    code:
      | "RATE_LIMITING_NOT_CONFIGURED"
      | "RATE_LIMITING_AUTH_FAILED"
      | "RATE_LIMITING_UNAVAILABLE"
      | "TRUSTED_IP_UNAVAILABLE",
    message: string
  ) {
    super(message);
    this.name = "RateLimitServiceUnavailableError";
    this.code = code;
  }
}

function getTrustedClientIp(request: Request): string {
  if (process.env.VERCEL === "1") {
    const ip = ipAddress(request);
    if (ip && isIP(ip)) {
      return ip;
    }
    throw new RateLimitServiceUnavailableError(
      "TRUSTED_IP_UNAVAILABLE",
      "The trusted Vercel client IP is unavailable."
    );
  }

  if (process.env.NODE_ENV !== "production") {
    return "local-development";
  }

  throw new RateLimitServiceUnavailableError(
    "TRUSTED_IP_UNAVAILABLE",
    "Configure trusted client-IP extraction for this hosting platform."
  );
}

function getLimiter(scope: RateLimitScope): Ratelimit {
  const existing = limiters.get(scope);
  if (existing) {
    return existing;
  }

  const policy = policies[scope];
  const limiter = new Ratelimit({
    redis: getUpstashRedis(),
    limiter: Ratelimit.slidingWindow(policy.requests, policy.window),
    prefix: `meterline:rate-limit:v1:${scope}`,
    analytics: false,
  });
  limiters.set(scope, limiter);
  return limiter;
}

export async function checkIpRateLimit(
  request: Request,
  scope: RateLimitScope
): Promise<RateLimitDecision> {
  try {
    const clientIp = getTrustedClientIp(request);
    const identifier = createHash("sha256").update(clientIp).digest("hex");
    const result = await getLimiter(scope).limit(identifier);
    const retryAfterSeconds = result.success
      ? undefined
      : Math.max(1, Math.ceil((result.reset - Date.now()) / 1_000));

    return {
      allowed: result.success,
      remaining: result.remaining,
      retryAfterSeconds,
    };
  } catch (error) {
    if (error instanceof RateLimitServiceUnavailableError) {
      throw error;
    }
    if (error instanceof UpstashConfigurationError) {
      throw new RateLimitServiceUnavailableError(
        "RATE_LIMITING_NOT_CONFIGURED",
        "Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN."
      );
    }

    if (
      error instanceof Error &&
      /\b(?:WRONGPASS|NOAUTH|unauthorized)\b|status(?:\s+code)?\s*401/i.test(
        error.message
      )
    ) {
      console.error("[rate-limit] Upstash rejected the REST credentials.");
      throw new RateLimitServiceUnavailableError(
        "RATE_LIMITING_AUTH_FAILED",
        "Verify that the Upstash REST URL and token belong to the same database."
      );
    }

    console.error(
      "[rate-limit] Upstash request failed:",
      error instanceof Error ? error.name : "Unknown error"
    );
    throw new RateLimitServiceUnavailableError(
      "RATE_LIMITING_UNAVAILABLE",
      "Upstash rate limiting could not be reached."
    );
  }
}
