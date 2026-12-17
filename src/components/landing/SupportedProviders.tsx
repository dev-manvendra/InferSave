import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

const PROVIDERS = [
  {
    name: "OpenAI",
    models: ["GPT-4o", "GPT-4o mini", "o3-mini"],
    note: "Prompt caching & Batch API",
  },
  {
    name: "Anthropic",
    models: ["Claude 3.7 Sonnet", "Claude 3.5 Haiku"],
    note: "Prompt caching & Message Batches",
  },
  {
    name: "Google Gemini",
    models: ["Gemini 2.5 Pro", "Gemini 2.5 Flash"],
    note: "Context caching & Batch mode",
  },
  {
    name: "Open-Weight & Cloud",
    models: ["Llama 3.3", "Mistral", "DeepSeek"],
    note: "Bedrock, Vertex, & serverless inference",
  },
];

export function SupportedProviders() {
  return (
    <section
      id="providers"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:py-20"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
            Supported LLM providers
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-neutral-950">
            Compare pricing across leading foundation models
          </h2>
        </div>
        <p className="text-sm text-neutral-600">
          Updated token, caching, and batch rates built into the engine.
        </p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROVIDERS.map((provider) => (
          <Card
            key={provider.name}
            padding="md"
            className="flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-sm"
          >
            <h3 className="text-base font-semibold text-neutral-900">
              {provider.name}
            </h3>
            <p className="mt-1 text-xs text-neutral-500">{provider.note}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {provider.models.map((model) => (
                <Badge key={model} variant="secondary" size="sm">
                  {model}
                </Badge>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
