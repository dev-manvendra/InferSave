"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Layers,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useWorkloadDraft } from "@/features/workload/hooks/useWorkloadDraft";
import {
  validateWorkloadDraft,
  type LineFieldErrors,
} from "@/features/workload/schemas/workloadSchema";
import type { WorkloadLineItem } from "@/features/workload/types";
import { cn } from "@/lib/utils";
import {
  WorkloadDescription,
  type ExtractionStatus,
} from "./WorkloadDescription";
import { WorkloadLine } from "./WorkloadLine";

type InputMode = "describe" | "manual";

export function WorkloadForm() {
  const {
    draft,
    isHydrated,
    setDescription,
    addLine,
    removeLine,
    updateLine,
    resetDraft,
  } = useWorkloadDraft();

  const [mode, setMode] = useState<InputMode>("describe");
  const [extractionStatus, setExtractionStatus] =
    useState<ExtractionStatus>("idle");
  const [extractionError, setExtractionError] = useState<string | null>(null);

  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [lineErrors, setLineErrors] = useState<Record<string, LineFieldErrors>>(
    {}
  );
  const [isCalculating, setIsCalculating] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleAnalyzeDescription = () => {
    const trimmed = draft.description.trim();
    if (!trimmed) {
      setExtractionStatus("error");
      setExtractionError(
        "Please enter a workload description or click 'Use example workload' to try one."
      );
      return;
    }
    if (trimmed.length < 20) {
      setExtractionStatus("error");
      setExtractionError(
        "Please add a bit more detail (e.g. model, monthly requests, or token sizes) so InferSafe can extract accurate workload lines."
      );
      return;
    }

    setExtractionError(null);
    setExtractionStatus("loading");

    // Day 1 UI preview: simulate AI extraction loading state
    setTimeout(() => {
      setExtractionStatus("success");
    }, 900);
  };

  const handleSimulateError = () => {
    setExtractionStatus("error");
    setExtractionError(
      "AI extraction could not reach the inference endpoint. Please try again or switch to Option B to enter your workload manually."
    );
  };

  const handleUpdateLine = (id: string, patch: Partial<WorkloadLineItem>) => {
    updateLine(id, patch);
    setSubmittedNotice(false);
    if (lineErrors[id]) {
      setLineErrors((prev) => {
        const nextLineErrors = { ...prev[id] };
        for (const key of Object.keys(patch) as Array<keyof WorkloadLineItem>) {
          delete nextLineErrors[key];
        }
        return { ...prev, [id]: nextLineErrors };
      });
    }
  };

  const handleRemoveLine = (id: string) => {
    removeLine(id);
    setSubmittedNotice(false);
    setLineErrors((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedNotice(false);
    setIsCalculating(true);

    const result = validateWorkloadDraft(draft);
    setValidationErrors(result.errors);
    setLineErrors(result.lineErrors);

    setTimeout(() => {
      setIsCalculating(false);
      if (result.valid) {
        setSubmittedNotice(true);
      }
    }, 350);
  };

  const handleReset = () => {
    resetDraft();
    setExtractionStatus("idle");
    setExtractionError(null);
    setValidationErrors([]);
    setLineErrors({});
    setSubmittedNotice(false);
  };

  if (!isHydrated) {
    return (
      <Card padding="lg" className="space-y-4">
        <div className="h-5 w-44 animate-pulse rounded bg-neutral-200" />
        <div className="h-32 w-full animate-pulse rounded-lg bg-neutral-100" />
        <div className="flex gap-3">
          <div className="h-9 w-40 animate-pulse rounded-md bg-neutral-200" />
          <div className="h-9 w-28 animate-pulse rounded-md bg-neutral-100" />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("describe")}
          className={cn(
            "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors",
            mode === "describe"
              ? "border-neutral-900 bg-neutral-900 text-white"
              : "border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50"
          )}
        >
          <Sparkles
            className={cn(
              "mt-0.5 h-5 w-5 shrink-0",
              mode === "describe" ? "text-emerald-400" : "text-emerald-600"
            )}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">
                Option A &ndash; Describe your workload
              </span>
              <Badge
                variant={mode === "describe" ? "success" : "secondary"}
                size="sm"
              >
                AI Intake
              </Badge>
            </div>
            <p
              className={cn(
                "mt-1 text-xs",
                mode === "describe" ? "text-neutral-300" : "text-neutral-500"
              )}
            >
              Explain your LLM usage in plain English and let InferSafe extract
              structured lines.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode("manual")}
          className={cn(
            "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors",
            mode === "manual"
              ? "border-neutral-900 bg-neutral-900 text-white"
              : "border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-50"
          )}
        >
          <SlidersHorizontal
            className={cn(
              "mt-0.5 h-5 w-5 shrink-0",
              mode === "manual" ? "text-emerald-400" : "text-neutral-700"
            )}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">
                Option B &ndash; Enter manually
              </span>
              <Badge
                variant={mode === "manual" ? "secondary" : "outline"}
                size="sm"
              >
                {draft.lines.length}{" "}
                {draft.lines.length === 1 ? "line" : "lines"}
              </Badge>
            </div>
            <p
              className={cn(
                "mt-1 text-xs",
                mode === "manual" ? "text-neutral-300" : "text-neutral-500"
              )}
            >
              Specify providers, models, token counts, quality tiers, caching,
              and batch ratios.
            </p>
          </div>
        </button>
      </div>

      {mode === "describe" ? (
        <Card padding="lg" className="space-y-5">
          <WorkloadDescription
            value={draft.description}
            onChange={(value) => {
              setDescription(value);
              if (extractionStatus !== "idle") {
                setExtractionStatus("idle");
                setExtractionError(null);
              }
            }}
            onAnalyze={handleAnalyzeDescription}
            status={extractionStatus}
            errorMessage={extractionError}
            onSimulateError={handleSimulateError}
          />

          {extractionStatus === "success" && (
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5 text-sm text-emerald-950">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <p className="font-medium">
                    Workload ready for review (Day 1 UI preview)
                  </p>
                  <p className="text-xs text-emerald-800">
                    Next step: review and fine-tune the structured workload
                    lines in Option B.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
                onClick={() => setMode("manual")}
              >
                Review workload lines
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card padding="lg">
          <form onSubmit={handleManualSubmit} className="space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">
                  Manual Workload Lines
                </h2>
                <p className="text-xs text-neutral-500">
                  Your draft is saved automatically in this browser.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" size="sm">
                  {draft.lines.length}{" "}
                  {draft.lines.length === 1 ? "line" : "lines"}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset draft
                </Button>
              </div>
            </div>

            {draft.lines.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50/70 px-6 py-12 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-200/70 text-neutral-700">
                  <Layers className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-neutral-900">
                  No workload lines yet
                </h3>
                <p className="mt-1 max-w-sm text-xs text-neutral-500">
                  Add your first workload line manually, or switch to Option A
                  to describe your usage in plain English.
                </p>
                <div className="mt-5 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <Button type="button" onClick={addLine}>
                    <Plus className="h-4 w-4" />
                    Add workload line
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setMode("describe")}
                  >
                    Switch to Option A
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {draft.lines.map((line, index) => (
                  <WorkloadLine
                    key={line.id}
                    index={index}
                    line={line}
                    errors={lineErrors[line.id]}
                    onUpdate={handleUpdateLine}
                    onRemove={handleRemoveLine}
                  />
                ))}
              </div>
            )}

            {validationErrors.length > 0 && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div className="space-y-1">
                  <p className="font-medium">
                    Please fix the highlighted fields:
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-red-700">
                    {validationErrors.map((error, idx) => (
                      <li key={`${error}-${idx}`}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {submittedNotice && validationErrors.length === 0 && (
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  Workload validated ({draft.lines.length}{" "}
                  {draft.lines.length === 1 ? "line" : "lines"}). Ready for the
                  deterministic cost engine.
                </span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={addLine}
              >
                <Plus className="h-4 w-4" />
                Add another workload line
              </Button>
              <Button
                type="submit"
                size="lg"
                isLoading={isCalculating}
                disabled={draft.lines.length === 0}
                className="w-full sm:w-auto"
              >
                {isCalculating ? "Validating workload…" : "Calculate LLM costs"}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
