
export type CatalogRole = 'flagship' | 'mid_tier' | 'smallest' | 'representative';

export type ModelPricing = {
    id: string;
    displayName: string;
    apiModelId: string;
    input: number;
    output: number;
    cachedInput: number | null;
    cacheWrite5m: number | null;
    cacheWrite1h: number | null;
    batchInput: number | null;
    batchOutput: number | null;
    status: 'active' | 'preview';
    notes: string;
    catalogRole: CatalogRole;
    catalogRoleBasis: string;
    catalogRoleSourceUrl: string;
};

export type ProviderCatalog = {
    id: string;
    name: string;
    sourceUrl: string;
    models: ModelPricing[];
};

export const VERIFIED_AT = '2026-12-18';
export const CATALOG_ROLE_POLICY =
    'Catalog positioning only; not task-specific quality. Use MODEL_TIERS.md for task-level suitability.';

export const MODEL_CATALOG: ProviderCatalog[] = [
    {
        "id": "openai",
        "name": "OpenAI",
        "sourceUrl": "https://developers.openai.com/api/docs/pricing",
        "models": [
            {
                "id": "openai-gpt-6.3-astra",
                "displayName": "GPT-6.3 Astra",
                "apiModelId": "gpt-6.3-astra",
                "input": 8.0,
                "output": 40.0,
                "cachedInput": 0.4,
                "cacheWrite5m": 10.0,
                "cacheWrite1h": 20.0,
                "batchInput": 4.0,
                "batchOutput": 20.0,
                "status": "active",
                "notes": "Standard short-context rates; long-context pricing applies above 272K input tokens.",
                "catalogRole": "flagship",
                "catalogRoleBasis": "Official provider positioning: described as the flagship model.",
                "catalogRoleSourceUrl": "https://developers.openai.com/api/docs/models/compare"
            },
            {
                "id": "openai-gpt-6.2-sol",
                "displayName": "GPT-6.2 Sol",
                "apiModelId": "gpt-6.2-sol",
                "input": 2.0,
                "output": 10.0,
                "cachedInput": 0.1,
                "cacheWrite5m": 2.5,
                "cacheWrite1h": 5.0,
                "batchInput": 1.0,
                "batchOutput": 5.0,
                "status": "active",
                "notes": "Standard short-context rates; long-context pricing applies above 272K input tokens.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Official provider positioning: described as a price-performance balance / go-to model.",
                "catalogRoleSourceUrl": "https://developers.openai.com/api/docs/models/compare"
            },
            {
                "id": "openai-gpt-6.1-terra",
                "displayName": "GPT-6.1 Terra",
                "apiModelId": "gpt-6.1-terra",
                "input": 1.0,
                "output": 5.0,
                "cachedInput": 0.05,
                "cacheWrite5m": 1.25,
                "cacheWrite1h": 2.5,
                "batchInput": 0.5,
                "batchOutput": 2.5,
                "status": "active",
                "notes": "Standard short-context rates; long-context pricing applies above 272K input tokens.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Provisional lineup placement only; provider positioning was not independently established for this exact entry.",
                "catalogRoleSourceUrl": "https://developers.openai.com/api/docs/pricing"
            },
            {
                "id": "openai-gpt-6-luna",
                "displayName": "GPT-6 Luna",
                "apiModelId": "gpt-6-luna",
                "input": 0.1,
                "output": 0.5,
                "cachedInput": 0.01,
                "cacheWrite5m": 0.125,
                "cacheWrite1h": 0.25,
                "batchInput": 0.05,
                "batchOutput": 0.25,
                "status": "active",
                "notes": "Standard short-context rates; long-context pricing applies above 272K input tokens.",
                "catalogRole": "smallest",
                "catalogRoleBasis": "Official provider positioning: described as the most efficient model for focused, high-volume tasks.",
                "catalogRoleSourceUrl": "https://developers.openai.com/api/docs/models/compare"
            }
        ]
    },
    {
        "id": "anthropic",
        "name": "Anthropic",
        "sourceUrl": "https://platform.claude.com/docs/en/about-claude/pricing",
        "models": [
            {
                "id": "anthropic-fable-5-2",
                "displayName": "Claude Fable 5.2",
                "apiModelId": "claude-fable-5-2",
                "input": 8.0,
                "output": 40.0,
                "cachedInput": 0.2,
                "cacheWrite5m": 10.0,
                "cacheWrite1h": 16.0,
                "batchInput": 4.0,
                "batchOutput": 20.0,
                "status": "active",
                "notes": "Batch API: 50% discount on input/output. Cache write values are 5-minute and 1-hour TTL.",
                "catalogRole": "flagship",
                "catalogRoleBasis": "Provider describes it as next-generation intelligence for long-running agents; classification is a lineup-role interpretation.",
                "catalogRoleSourceUrl": "https://claude.com/pricing"
            },
            {
                "id": "anthropic-opus-5-5",
                "displayName": "Claude Opus 5.5",
                "apiModelId": "claude-opus-5-5",
                "input": 4.0,
                "output": 20.0,
                "cachedInput": 0.2,
                "cacheWrite5m": 5.0,
                "cacheWrite1h": 8.0,
                "batchInput": 2.0,
                "batchOutput": 10.0,
                "status": "active",
                "notes": "Batch API: 50% discount on input/output. Cache write values are 5-minute and 1-hour TTL.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Provider positions Opus as a daily-driver model; not a claim that it is equivalent in quality to other providers' mid-tier models.",
                "catalogRoleSourceUrl": "https://claude.com/pricing"
            },
            {
                "id": "anthropic-sonnet-5-5",
                "displayName": "Claude Sonnet 5.5",
                "apiModelId": "claude-sonnet-5-5",
                "input": 2.0,
                "output": 10.0,
                "cachedInput": 0.1,
                "cacheWrite5m": 2.5,
                "cacheWrite1h": 4.0,
                "batchInput": 1.0,
                "batchOutput": 5.0,
                "status": "active",
                "notes": "Batch API: 50% discount on input/output. Cache write values are 5-minute and 1-hour TTL.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Provider positions Sonnet as high-performance for coding and agents.",
                "catalogRoleSourceUrl": "https://claude.com/pricing"
            },
            {
                "id": "anthropic-haiku-5-5",
                "displayName": "Claude Haiku 5.5",
                "apiModelId": "claude-haiku-5-5",
                "input": 0.1,
                "output": 0.5,
                "cachedInput": 0.01,
                "cacheWrite5m": 0.125,
                "cacheWrite1h": 0.2,
                "batchInput": 0.05,
                "batchOutput": 0.25,
                "status": "active",
                "notes": "Rates shown for prompts up to 100K tokens; above 100K input is $0.50 and output is $2.50 per MTok.",
                "catalogRole": "smallest",
                "catalogRoleBasis": "Provider describes Haiku as its fastest, most cost-efficient model.",
                "catalogRoleSourceUrl": "https://claude.com/pricing"
            }
        ]
    },
    {
        "id": "google-gemini",
        "name": "Google Gemini",
        "sourceUrl": "https://ai.google.dev/gemini-api/docs/pricing",
        "models": [
            {
                "id": "gemini-4-hydrogen",
                "displayName": "Gemini 4 Hydrogen",
                "apiModelId": "gemini-4-hydrogen",
                "input": 1.5,
                "output": 7.5,
                "cachedInput": 0.075,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": 0.75,
                "batchOutput": 3.75,
                "status": "active",
                "notes": "Paid standard rates. Implicit caching only; no explicit cache-write rate. Thinking tokens are billable.",
                "catalogRole": "flagship",
                "catalogRoleBasis": "Provisional role inferred from the current model-family lineup; confirm against the official model-selection guide before production use.",
                "catalogRoleSourceUrl": "https://ai.google.dev/gemini-api/docs/models"
            },
            {
                "id": "gemini-3.8-flash",
                "displayName": "Gemini 3.8 Flash",
                "apiModelId": "gemini-3.8-flash",
                "input": 0.75,
                "output": 3.75,
                "cachedInput": 0.075,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": 0.375,
                "batchOutput": 1.875,
                "status": "active",
                "notes": "Temporary rates through 2026-12-31. From 2027-01-01 standard becomes $1.50/$7.50, cached input $0.15; batch $0.75/$3.75, cached $0.075. Cache storage billed separately.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Flash-family speed/price positioning; role is provisional and the exact model identifier needs revalidation.",
                "catalogRoleSourceUrl": "https://ai.google.dev/gemini-api/docs/models"
            },
            {
                "id": "gemini-3.5-flash-lite",
                "displayName": "Gemini 3.5 Flash-Lite",
                "apiModelId": "gemini-3.5-flash-lite",
                "input": 0.3,
                "output": 2.5,
                "cachedInput": 0.03,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": 0.15,
                "batchOutput": 1.25,
                "status": "active",
                "notes": "Paid standard rates; context cache storage billed at $1.00 per 1M tokens per hour.",
                "catalogRole": "smallest",
                "catalogRoleBasis": "Flash-Lite is a lightweight lineup label; exact model identifier and current availability need revalidation.",
                "catalogRoleSourceUrl": "https://ai.google.dev/gemini-api/docs/models"
            }
        ]
    },
    {
        "id": "mistral",
        "name": "Mistral",
        "sourceUrl": "https://docs.mistral.ai/inference/pricing",
        "models": [
            {
                "id": "mistral-large-4",
                "displayName": "Mistral Large 4",
                "apiModelId": "mistral-large-4",
                "input": 0.7,
                "output": 2.1,
                "cachedInput": 0.07,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "API alias mistral-large-4; versioned ID mistral-large-4-0. Batch rate not included because a specific current discount was not verified.",
                "catalogRole": "flagship",
                "catalogRoleBasis": "Official model page describes Large 4 as Mistral's most capable model.",
                "catalogRoleSourceUrl": "https://docs.mistral.ai/models/mistral-large-4-0"
            },
            {
                "id": "mistral-5-flash",
                "displayName": "Mistral 5 Flash",
                "apiModelId": "mistral-5-flash",
                "input": 0.21,
                "output": 0.6,
                "cachedInput": 0.025,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "preview",
                "notes": "Public preview. Batch rate not included because a specific current discount was not verified.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Provisional role based on the Flash family label; this exact model entry requires official-ID revalidation.",
                "catalogRoleSourceUrl": "https://docs.mistral.ai/models"
            },
            {
                "id": "mistral-5-nano",
                "displayName": "Mistral 5 Nano",
                "apiModelId": "mistral-5-nano",
                "input": 0.105,
                "output": 0.3,
                "cachedInput": 0.0125,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "preview",
                "notes": "Public preview. Batch rate not included because a specific current discount was not verified.",
                "catalogRole": "smallest",
                "catalogRoleBasis": "Provisional role based on the Nano family label; this exact model entry requires official-ID revalidation.",
                "catalogRoleSourceUrl": "https://docs.mistral.ai/models"
            },
            {
                "id": "mistral-small-4",
                "displayName": "Mistral Small 4",
                "apiModelId": "mistral-small-2603",
                "input": 0.15,
                "output": 0.6,
                "cachedInput": null,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "Current pricing page does not list a cached-input rate. Batch rate not included.",
                "catalogRole": "mid_tier",
                "catalogRoleBasis": "Provider describes Small 4 as an efficient hybrid model; not a provider-published formal tier.",
                "catalogRoleSourceUrl": "https://docs.mistral.ai/models"
            }
        ]
    },
    {
        "id": "deepseek",
        "name": "DeepSeek",
        "sourceUrl": "https://api-docs.deepseek.com/quick_start/pricing/",
        "models": [
            {
                "id": "deepseek-v4-pro",
                "displayName": "DeepSeek V4 Pro",
                "apiModelId": "deepseek-v4-pro",
                "input": 1.32,
                "output": 3.96,
                "cachedInput": 0.044,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "Peak-period rates. Off-peak (all other hours) are half: input $0.66, output $1.98, cached input $0.022.",
                "catalogRole": "flagship",
                "catalogRoleBasis": "Provisional lineup role based on the Pro designation; pricing docs confirm model/version, not a formal tier label.",
                "catalogRoleSourceUrl": "https://api-docs.deepseek.com/quick_start/pricing/"
            },
            {
                "id": "deepseek-flash",
                "displayName": "DeepSeek V4.1 Flash 1214",
                "apiModelId": "deepseek-flash",
                "input": 0.3,
                "output": 1.2,
                "cachedInput": 0.006,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "Peak-period rates. Off-peak (all other hours) are half: input $0.15, output $0.60, cached input $0.003. API ID is deepseek-flash; version is 1214.",
                "catalogRole": "smallest",
                "catalogRoleBasis": "Provisional cost/speed role based on Flash designation; pricing docs confirm model/version, not a formal tier label.",
                "catalogRoleSourceUrl": "https://api-docs.deepseek.com/quick_start/pricing/"
            }
        ]
    },
    {
        "id": "groq",
        "name": "Groq",
        "sourceUrl": "https://console.groq.com/docs/models",
        "models": [
            {
                "id": "groq-gpt-oss-120b",
                "displayName": "GPT-OSS 120B (Groq-hosted)",
                "apiModelId": "openai/gpt-oss-120b",
                "input": 0.33,
                "output": 0.71,
                "cachedInput": 0.17,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": 0.165,
                "batchOutput": 0.355,
                "status": "active",
                "notes": "Current official model page rate. Batch is 50% off synchronous price; batch discount does not stack with prompt-cache discount.",
                "catalogRole": "flagship",
                "catalogRoleBasis": "Groq lists GPT-OSS 120B as a featured model and describes GPT-OSS 120B as OpenAI's flagship open-weight language model; this is a hosted-model distinction, not Groq-owned model positioning.",
                "catalogRoleSourceUrl": "https://console.groq.com/docs/models"
            },
            {
                "id": "groq-gpt-oss-20b",
                "displayName": "GPT-OSS 20B (Groq-hosted)",
                "apiModelId": "openai/gpt-oss-20b",
                "input": 0.17,
                "output": 0.36,
                "cachedInput": 0.09,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": 0.085,
                "batchOutput": 0.18,
                "status": "active",
                "notes": "Current official model page rate. Batch is 50% off synchronous price; batch discount does not stack with prompt-cache discount.",
                "catalogRole": "smallest",
                "catalogRoleBasis": "Size-based placement within the GPT-OSS family; Groq's current supported-model list and API availability should be rechecked.",
                "catalogRoleSourceUrl": "https://console.groq.com/docs/models"
            },
            {
                "id": "groq-qwen3.8-27b",
                "displayName": "Qwen 3.8 27B (Groq-hosted)",
                "apiModelId": "qwen/qwen3.8-27b",
                "input": 0.8,
                "output": 4.0,
                "cachedInput": null,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "preview",
                "notes": "Preview model. Batch availability not verified; do not apply the GPT-OSS batch discount.",
                "catalogRole": "representative",
                "catalogRoleBasis": "Hosted third-party model; no provider-defined flagship/mid/smallest position assigned.",
                "catalogRoleSourceUrl": "https://console.groq.com/docs/models"
            }
        ]
    },
    {
        "id": "together",
        "name": "Together AI",
        "sourceUrl": "https://www.together.ai/pricing",
        "models": [
            {
                "id": "together-glm-5.3",
                "displayName": "GLM-5.3 (Together-hosted)",
                "apiModelId": "zai-org/GLM-5.3",
                "input": 1.26,
                "output": 3.96,
                "cachedInput": 0.234,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "Together model page gives exact API endpoint and serverless price. Batch pricing left null pending confirmation of actual displayed batch values.",
                "catalogRole": "representative",
                "catalogRoleBasis": "Together hosts a broad third-party catalog; no provider-defined tier assigned.",
                "catalogRoleSourceUrl": "https://www.together.ai/pricing"
            },
            {
                "id": "together-kimi-k3.1-pro",
                "displayName": "Kimi K3.1 Pro (Together-hosted)",
                "apiModelId": "moonshotai/Kimi-K3.1-Pro",
                "input": 2.0,
                "output": 10.0,
                "cachedInput": 0.2,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "Together model page gives exact API endpoint and serverless price. Batch pricing left null pending confirmation.",
                "catalogRole": "representative",
                "catalogRoleBasis": "Together hosts a broad third-party catalog; no provider-defined tier assigned.",
                "catalogRoleSourceUrl": "https://www.together.ai/pricing"
            },
            {
                "id": "together-inkling-2-small",
                "displayName": "Inkling 2 Small (Together-hosted)",
                "apiModelId": "thinkingmachines/Inkling-2-Small",
                "input": 0.3,
                "output": 1.0,
                "cachedInput": 0.03,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "Together model page gives exact API endpoint and serverless price. Batch pricing left null pending confirmation.",
                "catalogRole": "representative",
                "catalogRoleBasis": "Together hosts a broad third-party catalog; no provider-defined tier assigned.",
                "catalogRoleSourceUrl": "https://www.together.ai/pricing"
            },
            {
                "id": "together-deepseek-flash-1214",
                "displayName": "DeepSeek V4.1 Flash 1214 (Together-hosted)",
                "apiModelId": "deepseek-ai/DeepSeek-V4.1-Flash-1214",
                "input": 0.24,
                "output": 0.96,
                "cachedInput": 0.0048,
                "cacheWrite5m": null,
                "cacheWrite1h": null,
                "batchInput": null,
                "batchOutput": null,
                "status": "active",
                "notes": "This is a separate Together-hosted endpoint and price, not the direct DeepSeek API endpoint.",
                "catalogRole": "representative",
                "catalogRoleBasis": "Third-party DeepSeek model served by Together; do not confuse this endpoint with the direct DeepSeek API.",
                "catalogRoleSourceUrl": "https://www.together.ai/pricing"
            }
        ]
    }
] as ProviderCatalog[];
