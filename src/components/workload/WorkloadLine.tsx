"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, type FieldHighlightStatus } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { LineFieldErrors } from "@/features/workload/schemas/workloadSchema";
import {
  MODELS_BY_PROVIDER,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineField,
  type WorkloadLineItem,
} from "@/features/workload/types";
import { ProviderSelect } from "./ProviderSelect";

export interface WorkloadLineProps {
  index: number;
  line: WorkloadLineItem;
  errors?: LineFieldErrors;
  onUpdate: (id: string, patch: Partial<WorkloadLineItem>) => void;
  onRemove: (id: string) => void;
  canRemove?: boolean;
}

export function WorkloadLine({
  index,
  line,
  errors,
  onUpdate,
  onRemove,
  canRemove = true,
}: WorkloadLineProps) {
  const baseModelOptions = MODELS_BY_PROVIDER[line.provider];
  const modelOptions = baseModelOptions.some((m) => m.value === line.model)
    ? baseModelOptions
    : [{ value: line.model, label: line.model }, ...baseModelOptions];

  const getFieldMeta = (
    field: WorkloadLineField
  ): { status: FieldHighlightStatus; labelBadge?: string } => {
    if (line.missingFields?.includes(field)) {
      return { status: "missing", labelBadge: "Missing" };
    }
    if (line.inferredFields?.includes(field)) {
      return { status: "inferred", labelBadge: "Inferred" };
    }
    return { status: "default" };
  };

  const clampPercentage = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const num = Number(raw);
    if (Number.isNaN(num)) return null;
    return Math.max(0, Math.min(100, num));
  };

  const parseWholeNumber = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const num = Number(raw);
    if (Number.isNaN(num)) return null;
    return Math.max(0, Math.trunc(num));
  };

  const missingCount = line.missingFields?.length ?? 0;
  const inferredCount = line.inferredFields?.length ?? 0;

  const providerMeta = getFieldMeta("provider");
  const modelMeta = getFieldMeta("model");
  const requestsMeta = getFieldMeta("monthlyRequests");
  const inputTokensMeta = getFieldMeta("avgInputTokens");
  const outputTokensMeta = getFieldMeta("avgOutputTokens");
  const taskTypeMeta = getFieldMeta("taskType");
  const qualityMeta = getFieldMeta("qualityRequirement");
  const prefixMeta = getFieldMeta("repeatedPrefixPct");
  const batchMeta = getFieldMeta("batchEligiblePct");

  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50/50 p-4 transition-colors duration-150 hover:border-neutral-300 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
            {index + 1}
          </span>
          <span className="truncate text-sm font-semibold text-neutral-900">
            {line.name.trim() || `Workload Line ${index + 1}`}
          </span>
          {missingCount > 0 && (
            <Badge variant="warning" size="sm">
              {missingCount} missing
            </Badge>
          )}
          {inferredCount > 0 && (
            <Badge
              variant="outline"
              size="sm"
              className="border-sky-200 bg-sky-50 text-sky-800"
            >
              {inferredCount} inferred
            </Badge>
          )}
        </div>

        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Remove workload line ${index + 1}`}
            onClick={() => onRemove(line.id)}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Input
          label="Workload name"
          placeholder="e.g. Support Copilot"
          value={line.name}
          error={errors?.name}
          onChange={(e) => onUpdate(line.id, { name: e.target.value })}
        />

        <ProviderSelect
          value={line.provider}
          status={providerMeta.status}
          labelBadge={providerMeta.labelBadge}
          onChange={(provider) => onUpdate(line.id, { provider })}
        />

        <Select
          label="Model"
          value={line.model}
          status={modelMeta.status}
          labelBadge={modelMeta.labelBadge}
          error={errors?.model}
          onChange={(e) => onUpdate(line.id, { model: e.target.value })}
          options={modelOptions}
        />

        <Input
          label="Requests per month"
          type="number"
          min={1}
          placeholder="e.g. 100000"
          value={line.monthlyRequests ?? ""}
          status={requestsMeta.status}
          labelBadge={requestsMeta.labelBadge}
          error={errors?.monthlyRequests}
          onChange={(e) =>
            onUpdate(line.id, {
              monthlyRequests: parseWholeNumber(e.target.value),
            })
          }
        />

        <Input
          label="Average input tokens"
          type="number"
          min={1}
          placeholder="e.g. 1200"
          value={line.avgInputTokens ?? ""}
          status={inputTokensMeta.status}
          labelBadge={inputTokensMeta.labelBadge}
          error={errors?.avgInputTokens}
          onChange={(e) =>
            onUpdate(line.id, {
              avgInputTokens: parseWholeNumber(e.target.value),
            })
          }
        />

        <Input
          label="Average output tokens"
          type="number"
          min={0}
          placeholder="e.g. 350"
          value={line.avgOutputTokens ?? ""}
          status={outputTokensMeta.status}
          labelBadge={outputTokensMeta.labelBadge}
          error={errors?.avgOutputTokens}
          onChange={(e) =>
            onUpdate(line.id, {
              avgOutputTokens: parseWholeNumber(e.target.value),
            })
          }
        />

        <Select
          label="Task type"
          value={line.taskType}
          status={taskTypeMeta.status}
          labelBadge={taskTypeMeta.labelBadge}
          onChange={(e) =>
            onUpdate(line.id, { taskType: e.target.value as TaskType })
          }
          options={TASK_TYPE_OPTIONS}
        />

        <Select
          label="Quality requirement"
          value={line.qualityRequirement}
          status={qualityMeta.status}
          labelBadge={qualityMeta.labelBadge}
          onChange={(e) =>
            onUpdate(line.id, {
              qualityRequirement: e.target.value as QualityRequirement,
            })
          }
          options={QUALITY_REQUIREMENT_OPTIONS}
        />

        <Input
          label="Repeated input prefix (%)"
          type="number"
          min={0}
          max={100}
          hint="Eligible for prompt caching"
          value={line.repeatedPrefixPct ?? ""}
          status={prefixMeta.status}
          labelBadge={prefixMeta.labelBadge}
          error={errors?.repeatedPrefixPct}
          onChange={(e) =>
            onUpdate(line.id, {
              repeatedPrefixPct: clampPercentage(e.target.value),
            })
          }
        />

        <Input
          label="Batch-eligible requests (%)"
          type="number"
          min={0}
          max={100}
          hint="Async jobs eligible for batch API"
          value={line.batchEligiblePct ?? ""}
          status={batchMeta.status}
          labelBadge={batchMeta.labelBadge}
          error={errors?.batchEligiblePct}
          onChange={(e) =>
            onUpdate(line.id, {
              batchEligiblePct: clampPercentage(e.target.value),
            })
          }
        />
      </div>

      {line.clarifications && line.clarifications.length > 0 && (
        <div className="mt-4 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
          <ul className="list-disc space-y-0.5 pl-4">
            {line.clarifications.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
