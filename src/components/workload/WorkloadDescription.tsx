"use client";

import { AlertCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MAX_WORKLOAD_DESCRIPTION_LENGTH } from "@/features/workload/constants";

export type ExtractionStatus = "idle" | "loading" | "error" | "success";

export const EXAMPLE_WORKLOAD_DESCRIPTION =
  "We run a customer support copilot on GPT-4o handling ~450,000 requests per month. Each call sends a 1,800-token system prompt + policy context (about 75% repeated across requests) and ~400 output tokens. We also run a nightly ticket-tagging and summarization job on Claude 3.7 Sonnet with 120,000 requests/month (2,000 input, 250 output tokens), 100% batch-eligible.";

export interface WorkloadDescriptionProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  status: ExtractionStatus;
  errorMessage?: string | null;
  onSwitchToManual?: () => void;
}

export function WorkloadDescription({
  value,
  onChange,
  onAnalyze,
  status,
  errorMessage,
  onSwitchToManual,
}: WorkloadDescriptionProps) {
  const isLoading = status === "loading";

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <label
            htmlFor="workload-description"
            className="block text-sm font-semibold text-neutral-900"
          >
            Describe your LLM workload in plain English
          </label>
          <p className="mt-0.5 text-xs text-neutral-500">
            Include providers, models, monthly requests, token sizes, caching, or
            async batch jobs.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading}
          onClick={() => onChange(EXAMPLE_WORKLOAD_DESCRIPTION)}
        >
          Use example workload
        </Button>
      </div>

      <div className="space-y-1.5">
        <textarea
          id="workload-description"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
          maxLength={MAX_WORKLOAD_DESCRIPTION_LENGTH}
          rows={6}
          placeholder="e.g. We process 300k support chats/month on GPT-4o with 1,500 input tokens (60% repeated system prompt) and 350 output tokens..."
          className="w-full rounded-lg border border-neutral-300 bg-white p-3.5 text-sm leading-relaxed text-neutral-900 transition-colors duration-150 placeholder:text-neutral-400 hover:border-neutral-400 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 focus:outline-none disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:opacity-70"
        />
        <div className="flex justify-end text-xs text-neutral-400">
          {value.length.toLocaleString()} /{" "}
          {MAX_WORKLOAD_DESCRIPTION_LENGTH.toLocaleString()} characters
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600">
        <span className="font-semibold text-neutral-800">Example: </span>
        {EXAMPLE_WORKLOAD_DESCRIPTION}
      </div>

      {isLoading && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900"
        >
          <Sparkles className="h-4 w-4 shrink-0 animate-pulse text-emerald-700" />
          <div>
            <p className="font-medium">Extracting structured workload lines…</p>
            <p className="text-xs text-emerald-700">
              Inferring providers, models, token volumes, and caching/batch
              eligibility.
            </p>
          </div>
        </div>
      )}

      {status === "error" && errorMessage && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-medium">Could not extract workload</p>
              <p className="mt-0.5 text-xs text-red-700">{errorMessage}</p>
            </div>
          </div>
          {onSwitchToManual && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSwitchToManual}
              className="w-full shrink-0 border-red-300 bg-white text-red-800 hover:bg-red-100/60 sm:w-auto"
            >
              Enter manually
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Button
          type="button"
          size="lg"
          isLoading={isLoading}
          onClick={onAnalyze}
          className="w-full sm:w-auto"
        >
          <Sparkles className="h-4 w-4" />
          {isLoading ? "Analyzing workload…" : "Analyze workload"}
        </Button>

        <span className="text-xs text-neutral-500">
          Powered by Gemini Flash-Lite &middot; Manual entry always available
        </span>
      </div>
    </div>
  );
}
