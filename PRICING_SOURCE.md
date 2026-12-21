# Pricing Sources

## 1. Overview

InferSafe uses a centralized model catalog for deterministic cost calculations.

- Currency: USD
- Pricing unit: USD per 1 million tokens
- Last catalog verification: **2026-12-18**
- Sources: Official provider pricing and model documentation.

The prices below represent the values recorded in the project's model catalog. They are not guaranteed quotes or contractual rates.

## 2. OpenAI

**Official pricing:** https://developers.openai.com/api/docs/pricing  
**Model comparison:** https://developers.openai.com/api/docs/models/compare  
**Checked:** 2026-12-18

| Model | Input | Output | Cached input | 5m cache write | 1h cache write | Batch input | Batch output |
|---|---:|---:|---:|---:|---:|---:|---:|
| GPT-6.3 Astra | $8.00 | $40.00 | $0.40 | $10.00 | $20.00 | $4.00 | $20.00 |
| GPT-6.2 Sol | $2.00 | $10.00 | $0.10 | $2.50 | $5.00 | $1.00 | $5.00 |
| GPT-6.1 Terra | $1.00 | $5.00 | $0.05 | $1.25 | $2.50 | $0.50 | $2.50 |
| GPT-6 Luna | $0.10 | $0.50 | $0.01 | $0.125 | $0.25 | $0.05 | $0.25 |

All prices are per 1M tokens.

**Notes:**
- These are standard short-context rates.
- Long-context pricing applies above 272K input tokens.
- Batch rates are recorded separately from standard rates.
- Cache writes use different time-to-live rates.

## 3. Anthropic

**Official pricing:** https://platform.claude.com/docs/en/about-claude/pricing  
**Prompt caching:** https://platform.claude.com/docs/en/build-with-claude/prompt-caching  
**Checked:** 2026-12-18

| Model | Input | Output | Cached input | 5m cache write | 1h cache write | Batch input | Batch output |
|---|---:|---:|---:|---:|---:|---:|---:|
| Claude Fable 5.2 | $8.00 | $40.00 | $0.20 | $10.00 | $16.00 | $4.00 | $20.00 |
| Claude Opus 5.5 | $4.00 | $20.00 | $0.20 | $5.00 | $8.00 | $2.00 | $10.00 |
| Claude Sonnet 5.5 | $2.00 | $10.00 | $0.10 | $2.50 | $4.00 | $1.00 | $5.00 |
| Claude Haiku 5.5 | $0.10 | $0.50 | $0.01 | $0.125 | $0.20 | $0.05 | $0.25 |

All prices are per 1M tokens.

**Notes:**
- The listed Haiku rates apply to prompts up to 100K tokens. Higher prompt lengths have different rates.
- Batch API rates represent a 50% discount on eligible input/output usage.
- Cache writes depend on the cache TTL.
- Cached input is billed separately from ordinary input.

## 4. Google Gemini

**Official pricing:** https://ai.google.dev/gemini-api/docs/pricing  
**Model documentation:** https://ai.google.dev/gemini-api/docs/models  
**Checked:** 2026-12-18

| Model | Input | Output | Cached input | Batch input | Batch output |
|---|---:|---:|---:|---:|---:|
| Gemini 4 Hydrogen | $1.50 | $7.50 | $0.075 | $0.75 | $3.75 |
| Gemini 3.8 Flash | $0.75 | $3.75 | $0.075 | $0.375 | $1.875 |
| Gemini 3.5 Flash-Lite | $0.30 | $2.50 | $0.03 | $0.15 | $1.25 |

All prices are per 1M tokens.

**Notes:**
- Gemini 3.8 Flash has temporary rates through 2026-12-31.
- From 2027-01-01, its recorded standard rates change to $1.50 input and $7.50 output per 1M tokens. Cached input becomes $0.15.
- Gemini 3.8 Flash batch rates also change from $0.375/$1.875 to $0.75/$3.75.
- Context cache storage may be billed separately.
- Thinking tokens are billable.
- Explicit cache-write prices are not recorded for these models.

## 5. Mistral

**Official pricing:** https://docs.mistral.ai/inference/pricing  
**Model documentation:** https://docs.mistral.ai/models  
**Checked:** 2026-12-18

| Model | Input | Output | Cached input | Batch input | Batch output |
|---|---:|---:|---:|---:|---:|
| Mistral Large 4 | $0.70 | $2.10 | $0.07 | Not listed | Not listed |
| Mistral 5 Flash | $0.21 | $0.60 | $0.025 | Not listed | Not listed |
| Mistral 5 Nano | $0.105 | $0.30 | $0.0125 | Not listed | Not listed |
| Mistral Small 4 | $0.15 | $0.60 | Not listed | Not listed | Not listed |

All prices are per 1M tokens.

**Notes:**
- Mistral 5 Flash and Mistral 5 Nano are marked as preview entries in the catalog.
- Mistral Small 4 uses the API model identifier `mistral-small-2603`.
- Missing cache or batch prices are represented as `null`, not zero.
- No generic batch discount is assumed for Mistral.

## 6. DeepSeek

**Official pricing:** https://api-docs.deepseek.com/quick_start/pricing/  
**Checked:** 2026-12-18

| Model | Peak input | Peak output | Peak cached input | Off-peak input | Off-peak output | Off-peak cached input |
|---|---:|---:|---:|---:|---:|---:|
| DeepSeek V4 Pro | $1.32 | $3.96 | $0.044 | $0.66 | $1.98 | $0.022 |
| DeepSeek V4.1 Flash 1214 | $0.30 | $1.20 | $0.006 | $0.15 | $0.60 | $0.003 |

All prices are per 1M tokens.

**Notes:**
- The catalog stores peak-period rates as its default values.
- Off-peak rates are half the peak rates.
- The calculator must account for the applicable pricing period when estimating actual usage.
- No batch discount or cache-write rate is assumed.

## 7. Groq

**Official model documentation:** https://console.groq.com/docs/models  
**Checked:** 2026-12-18

| Model | Input | Output | Cached input | Batch input | Batch output |
|---|---:|---:|---:|---:|---:|
| GPT-OSS 120B (Groq-hosted) | $0.33 | $0.71 | $0.17 | $0.165 | $0.355 |
| GPT-OSS 20B (Groq-hosted) | $0.17 | $0.36 | $0.09 | $0.085 | $0.18 |
| Qwen 3.8 27B (Groq-hosted) | $0.80 | $4.00 | Not listed | Not listed | Not listed |

All prices are per 1M tokens.

**Notes:**
- The GPT-OSS batch rates are 50% below the synchronous rates.
- Batch and prompt-cache discounts are not assumed to stack for these GPT-OSS entries.
- Qwen 3.8 27B is marked as a preview model.
- No unsupported batch or caching prices are inferred for the preview entry.

## 8. Together AI

**Official pricing:** https://www.together.ai/pricing  
**Checked:** 2026-12-18

| Model | Input | Output | Cached input | Batch input | Batch output |
|---|---:|---:|---:|---:|---:|
| GLM-5.3 (Together-hosted) | $1.26 | $3.96 | $0.234 | Not listed | Not listed |
| Kimi K3.1 Pro (Together-hosted) | $2.00 | $10.00 | $0.20 | Not listed | Not listed |
| Inkling 2 Small (Together-hosted) | $0.30 | $1.00 | $0.03 | Not listed | Not listed |
| DeepSeek V4.1 Flash 1214 (Together-hosted) | $0.24 | $0.96 | $0.0048 | Not listed | Not listed |

All prices are per 1M tokens.

**Notes:**
- These are Together-hosted endpoints and their prices must not be confused with direct provider API prices.
- The Together-hosted DeepSeek endpoint has a different model identifier and pricing from the direct DeepSeek API.
- Batch prices are not assumed where a verified rate is unavailable.

## 9. Pricing Calculation Rules

InferSafe follows these calculation rules:

1. Input and output tokens are priced independently.
2. Cost per token bucket is calculated as:

   `token_count × price_per_1M / 1,000,000`

3. Cached input is calculated separately from uncached input.
4. Cache writes and cache storage are separate cost components where applicable.
5. Batch pricing is used only when the model has an explicitly recorded batch rate.
6. A `null` price means unsupported or unverified, not free.
7. Costs are summed at full precision and rounded for display.
8. Provider-specific discount stacking rules must be respected.
9. Direct API and hosted-provider endpoints are treated as separate pricing entries.

## 10. Scope and Limitations

The catalog focuses on text/chat token pricing.

It does not automatically include:

- Tool calls and web search charges.
- Audio and video processing.
- Image generation.
- Embeddings and reranking.
- Fine-tuning.
- Dedicated capacity and provisioned throughput.
- Taxes, currency conversion, and regional surcharges.
- Negotiated enterprise discounts.

These costs should be added as separate components when applicable.

## 11. Maintenance

- Review official provider pricing at least monthly.
- Recheck the catalog after provider model or pricing announcements.
- Update the catalog verification date after checking the official sources.
- Keep pricing data separate from calculation logic.
- Never silently replace missing pricing values with zero.

**Catalog verification date: 2026-12-18.**