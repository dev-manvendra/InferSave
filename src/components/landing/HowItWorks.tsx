import {
  Calculator,
  FileText,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { Card } from "@/components/ui/Card";

const STEPS = [
  {
    step: "01",
    icon: FileText,
    title: "Describe your workload",
    description:
      "Write your LLM usage in plain English or fill out the structured workload form—no account or API keys required.",
  },
  {
    step: "02",
    icon: SlidersHorizontal,
    title: "AI extraction & review",
    description:
      "InferSafe converts your description into structured workload lines so you can review and adjust models, request volume, and token counts.",
  },
  {
    step: "03",
    icon: Calculator,
    title: "Deterministic cost analysis",
    description:
      "Our deterministic cost engine computes current spend and savings across model alternatives, caching, batching, routing, and committed capacity.",
  },
  {
    step: "04",
    icon: Share2,
    title: "Results & shareable report",
    description:
      "Explore current vs. optimized costs, save your report if desired, and share a privacy-safe URL with your team.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:py-20"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
          How it works
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-neutral-950">
          From plain-English workload to auditable savings in minutes
        </h2>
        <p className="mt-3 text-base text-neutral-600">
          AI handles the messy intake; deterministic math handles every dollar.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.step}
              padding="lg"
              className="flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-semibold text-neutral-400">
                  {item.step}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-neutral-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                {item.description}
              </p>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
