# MODEL_TIERS.md

## 1. Purpose

InferSafe uses task type and quality requirements to identify potentially suitable LLM alternatives.

A cheaper model should not automatically be recommended simply because it has a lower token price.

Model suitability depends on:

- Task complexity.
- Reasoning requirements.
- Output reliability.
- Latency requirements.
- Cost constraints.
- The quality level required by the workload.

This document describes the model-selection framework and the reasoning behind its placements.

## 2. Quality Tier Definitions

InferSafe uses three quality requirements.

| Tier | Meaning | Typical use |
|---|---|---|
| Frontier | High-capability models intended for complex reasoning and demanding tasks | Complex coding, difficult reasoning, high-stakes generation |
| Balanced | Models offering a practical balance between capability, latency, and cost | General chat, RAG, summarization, routine code assistance |
| Fast Economical | Lightweight and cost-efficient models for simpler, high-volume workloads | Classification, extraction, routing, short summaries |

These are application-level suitability categories. They are not standardized industry-wide model rankings.

A model's price category does not automatically determine its quality tier.

## 3. Task-Specific Suitability

The following matrix describes the intended selection framework.

| Task type | Frontier suitability | Balanced suitability | Fast Economical suitability |
|---|---|---|---|
| Chat | Complex conversations and multi-step reasoning | General assistant conversations | Simple FAQs and repetitive responses |
| RAG | Complex synthesis across multiple retrieved documents | Standard grounded question answering | Simple retrieval-based answers and routing |
| Summarization | Long, complex documents requiring careful synthesis | General document and conversation summaries | Short, repetitive summaries |
| Classification | Ambiguous or nuanced classification | General multi-class classification | High-volume, clearly defined categories |
| Extraction | Complex documents and ambiguous fields | Structured extraction from ordinary documents | Simple schema-based extraction |
| Code Generation | Complex architecture, debugging, and multi-step implementation | Routine functions, components, and code assistance | Templates and straightforward code transformations |
| Evaluation | Complex reasoning-based assessment and nuanced judging | Standard quality checks and rubric-based evaluation | Simple format, schema, and rule-based checks |

## 4. Model Placement and Sources

The following model groups are candidates for the corresponding quality requirements. They are based on provider positioning and model-family descriptions, not on a single cross-provider benchmark.

### 4.1 Frontier candidates

| Provider | Model | Placement rationale | Source |
|---|---|---|---|
| OpenAI | GPT-6.3 Astra | Provider-designated flagship model | https://developers.openai.com/api/docs/models/compare |
| Anthropic | Claude Fable 5.2 | Positioned for demanding reasoning and long-horizon agentic work | https://claude.com/pricing |
| Anthropic | Claude Opus 5.5 | High-capability model for long-running agentic work | https://claude.com/pricing |
| Google | Gemini 4 Hydrogen | Provisional high-capability family placement | https://ai.google.dev/gemini-api/docs/models |
| Mistral | Mistral Large 4 | Provider describes it as its most capable model | https://docs.mistral.ai/models/mistral-large-4-0 |
| DeepSeek | DeepSeek V4 Pro | Provisional placement based on the Pro model designation | https://api-docs.deepseek.com/quick_start/pricing/ |

### 4.2 Balanced candidates

| Provider | Model | Placement rationale | Source |
|---|---|---|---|
| OpenAI | GPT-6.2 Sol | Provider positions it as a price-performance balance | https://developers.openai.com/api/docs/models/compare |
| OpenAI | GPT-6.1 Terra | Provisional middle-lineup placement | https://developers.openai.com/api/docs/pricing |
| Anthropic | Claude Sonnet 5.5 | Provider positions Sonnet for a balance of speed and intelligence | https://claude.com/pricing |
| Anthropic | Claude Opus 5.5 | May also serve balanced workloads where its capability is justified | https://claude.com/pricing |
| Google | Gemini 3.8 Flash | Flash-family speed and price positioning | https://ai.google.dev/gemini-api/docs/models |
| Mistral | Mistral Small 4 | Provider describes it as an efficient hybrid model | https://docs.mistral.ai/models |
| Mistral | Mistral 5 Flash | Provisional placement based on the Flash family designation | https://docs.mistral.ai/models |

### 4.3 Fast Economical candidates

| Provider | Model | Placement rationale | Source |
|---|---|---|---|
| OpenAI | GPT-6 Luna | Provider describes it as an efficient model for focused, high-volume tasks | https://developers.openai.com/api/docs/models/compare |
| Anthropic | Claude Haiku 5.5 | Provider describes Haiku as its fastest, most cost-efficient model | https://claude.com/pricing |
| Google | Gemini 3.5 Flash-Lite | Lightweight model-family positioning | https://ai.google.dev/gemini-api/docs/models |
| Mistral | Mistral 5 Nano | Provisional placement based on the Nano family designation | https://docs.mistral.ai/models |
| DeepSeek | DeepSeek V4.1 Flash 1214 | Provisional cost/speed placement based on the Flash designation | https://api-docs.deepseek.com/quick_start/pricing/ |
| Groq | GPT-OSS 20B (Groq-hosted) | Smaller model within the GPT-OSS family | https://console.groq.com/docs/models |

## 5. Hosted Model Considerations

Groq and Together AI host models developed by other organizations.

Their hosted model entries should not be treated as independent model families with automatically established quality tiers.

| Provider | Model | Placement approach |
|---|---|---|
| Groq | GPT-OSS 120B | Evaluate as a hosted large open-weight model; frontier suitability requires task evaluation |
| Groq | GPT-OSS 20B | Fast-economical candidate based on family size |
| Groq | Qwen 3.8 27B | Representative hosted model; no formal tier assigned |
| Together AI | GLM-5.3 | Representative hosted model; evaluate before assigning a task-specific tier |
| Together AI | Kimi K3.1 Pro | Representative hosted model; evaluate before assigning a task-specific tier |
| Together AI | Inkling 2 Small | Representative hosted model; evaluate before assigning a task-specific tier |
| Together AI | DeepSeek V4.1 Flash 1214 | Hosted DeepSeek endpoint; evaluate separately from the direct DeepSeek API |

Sources:

- Groq: https://console.groq.com/docs/models
- Together AI: https://www.together.ai/pricing

## 6. Task-Specific Placement Judgment

Provider documentation usually describes model capabilities, speed, and intended use cases. It does not establish a universal quality ranking across all seven workload types.

The following placements therefore involve engineering judgment.

| Task type | Where judgment is required | Reason |
|---|---|---|
| Chat | Frontier vs. balanced | Conversation difficulty and reasoning depth vary considerably |
| RAG | All three tiers | Retrieval quality, context length, and answer grounding influence results |
| Summarization | Balanced vs. fast economical | Document length and the importance of preserving details matter |
| Classification | Balanced vs. fast economical | Label ambiguity and error tolerance determine required capability |
| Extraction | Balanced vs. fast economical | Schema complexity and document variability affect reliability |
| Code generation | Frontier vs. balanced | A simple code snippet and a multi-file implementation require different capabilities |
| Evaluation | Frontier vs. balanced vs. fast economical | Simple validation differs from nuanced reasoning-based evaluation |

## 7. Important Limitations

These placements are candidate recommendations, not guarantees of equivalent quality.

In particular:

1. A model's provider-designated flagship status does not prove it is best for every task.
2. A smaller model may outperform a larger model on a narrowly defined task.
3. Models from different providers should not be compared using token price alone.
4. Provider-reported benchmarks may use different datasets, evaluation methods, and scoring criteria.
5. Preview models require additional verification before production use.
6. Task-specific quality should ideally be validated using the application's own evaluation dataset.

## 8. Recommended Evaluation Method

For production-grade model selection, InferSafe should eventually evaluate candidate models using representative workload examples.

Suggested evaluation dimensions:

| Task | Evaluation dimensions |
|---|---|
| Chat | Answer correctness, instruction following, response quality |
| RAG | Faithfulness, relevance, citation accuracy |
| Summarization | Coverage, factual consistency, conciseness |
| Classification | Accuracy, precision, recall, F1 |
| Extraction | Field accuracy, schema validity, completeness |
| Code generation | Test pass rate, correctness, maintainability |
| Evaluation | Agreement with human judgments, consistency, rubric adherence |

The recommended process is:

1. Create a representative dataset for each task type.
2. Run candidate models against the same dataset.
3. Score their outputs using task-specific metrics.
4. Compare quality, latency, and cost.
5. Establish minimum acceptable quality thresholds.
6. Recommend only models that meet the required threshold.

## 9. Final Policy

InferSafe prioritizes suitability before cost.

A recommendation should satisfy the workload's quality requirement before being selected as a cheaper alternative.

**Important distinction:** Catalog roles such as `flagship`, `mid_tier`, and `smallest` describe provider lineup positioning. They are not equivalent to task-specific quality tiers.

Task suitability requires additional evaluation and should be updated as models and benchmarks change.