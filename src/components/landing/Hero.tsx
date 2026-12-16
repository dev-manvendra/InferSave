import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const SAMPLE_BREAKDOWN = [
  { label: "Model routing & alternatives", savings: "-$1,420/mo" },
  { label: "Prompt caching (system & RAG)", savings: "-$680/mo" },
  { label: "Batch API for async jobs", savings: "-$410/mo" },
  { label: "Committed capacity discount", savings: "-$290/mo" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-neutral-200/80 bg-gradient-to-b from-emerald-50/50 via-white to-white">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
        <div className="space-y-6 lg:col-span-7">
          <Badge variant="success" className="gap-1.5 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5" />
            Free &middot; No account required &middot; Deterministic engine
          </Badge>

          <h1 className="text-4xl font-bold tracking-tight text-neutral-950 sm:text-5xl lg:leading-[1.12]">
            Cut your LLM spend with transparent, deterministic cost analysis
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg">
            Describe your AI workload in plain English or enter usage manually.
            InferSafe structures your workload lines and calculates exact monthly
            and annual savings across model alternatives, caching, batching,
            routing, and committed capacity.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/analyze">
              <Button size="lg" className="w-full sm:w-auto">
                Analyze your LLM costs
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/#how-it-works">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                See how it works
              </Button>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-neutral-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              No signup or API keys needed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Exact pricing math, zero LLM guesswork
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Shareable privacy-safe reports
            </span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Card padding="lg" className="border-neutral-200/90 shadow-md">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div>
                <p className="text-xs font-medium text-neutral-500 uppercase">
                  Sample Cost Report
                </p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-900">
                  Customer Support + RAG Copilot
                </p>
              </div>
              <Badge variant="success" className="gap-1">
                <TrendingDown className="h-3.5 w-3.5" />
                58% savings
              </Badge>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-neutral-50 p-4">
              <div>
                <p className="text-xs text-neutral-500">Current Spend</p>
                <p className="mt-1 text-2xl font-bold text-neutral-900">
                  $4,850
                  <span className="text-xs font-normal text-neutral-500">
                    /mo
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-neutral-500">Optimized Spend</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">
                  $2,050
                  <span className="text-xs font-normal text-neutral-500">
                    /mo
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <p className="text-xs font-medium text-neutral-500 uppercase">
                Optimization Breakdown
              </p>
              {SAMPLE_BREAKDOWN.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-neutral-700">{item.label}</span>
                  <span className="font-mono font-medium text-emerald-700">
                    {item.savings}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-neutral-100 pt-4 text-xs text-neutral-500">
              <span>Projected annual savings</span>
              <span className="font-semibold text-neutral-900">$33,600/yr</span>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
