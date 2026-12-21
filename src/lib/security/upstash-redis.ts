import "server-only";

import { Redis } from "@upstash/redis";

let client: Redis | null = null;

export class UpstashConfigurationError extends Error {
  constructor() {
    super("Upstash Redis REST credentials are missing or invalid.");
    this.name = "UpstashConfigurationError";
  }
}

export function getUpstashRedis(): Redis {
  if (client) {
    return client;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    throw new UpstashConfigurationError();
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new UpstashConfigurationError();
  }

  if (parsedUrl.protocol !== "https:") {
    throw new UpstashConfigurationError();
  }

  client = new Redis({ url: parsedUrl.toString(), token });
  return client;
}
