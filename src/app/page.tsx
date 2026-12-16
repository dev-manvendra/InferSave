import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Features } from "@/components/landing/Features";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { SupportedProviders } from "@/components/landing/SupportedProviders";
import { Button } from "@/components/ui/Button";

export default function Home() {
  return (
    <main>
      <Hero />
      <HowItWorks />
      <Features />
      <SupportedProviders />

      <section className="border-t border-neutral-200/80 bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to see how much you can save?
            </h2>
            <p className="mt-2 text-sm text-neutral-300 sm:text-base">
              Run a free, deterministic cost analysis in minutes—no account or
              API keys required.
            </p>
          </div>
          <Link href="/analyze">
            <Button
              size="lg"
              className="bg-emerald-500 text-neutral-950 hover:bg-emerald-400"
            >
              Analyze your LLM costs
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </main>
  );
}
