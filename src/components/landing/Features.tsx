import {
  Cpu,
  DatabaseZap,
  GitFork,
  Layers,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Card } from "@/components/ui/Card";

const FEATURES = [
  {
    icon: GitFork,
    title: "Model Alternatives & Routing",
    description:
      "Identify workloads overpaying for frontier models and route routine traffic to faster, lower-cost tiers without sacrificing quality.",
  },
  {
    icon: DatabaseZap,
    title: "Prompt Caching Savings",
    description:
      "Quantify token discounts on repeated system prompts, tool definitions, and shared RAG context across high-frequency calls.",
  },
  {
    icon: Layers,
    title: "Batch API Opportunities",
    description:
      "Flag asynchronous jobs—such as summarization, enrichment, and evals—eligible for up to 50% batch processing discounts.",
  },
  {
    icon: Cpu,
    title: "Committed Capacity & Volume",
    description:
      "Model provisioned-throughput and committed-spend discounts when your baseline token volume is steady and predictable.",
  },
  {
    icon: ShieldCheck,
    title: "100% Deterministic Engine",
    description:
      "Every cost comparison and savings projection is calculated with transparent, reproducible formulas—never hallucinated by an LLM.",
  },
  {
    icon: Lock,
    title: "Privacy-Safe Shareable Reports",
    description:
      "Generate a unique report link with dynamic social previews while keeping raw prompts, internal architecture, and keys private.",
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="border-y border-neutral-200/80 bg-neutral-50/60"
    >
      <div className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
            Benefits &amp; optimization features
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-neutral-950">
            Every major LLM cost lever, analyzed side by side
          </h2>
          <p className="mt-3 text-base text-neutral-600">
            Stop guessing which optimization will move the needle. See the exact
            impact of each strategy on your monthly and annual bill.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                padding="lg"
                className="transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-sm"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-neutral-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                  {feature.description}
                </p>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
