"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { LineFieldErrors } from "@/features/workload/schemas/workloadSchema";
import {
  MODELS_BY_PROVIDER,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  type QualityRequirement,
  type TaskType,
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
  const modelOptions = MODELS_BY_PROVIDER[line.provider];

  const clampPercentage = (raw: string) => {
    const num = Number(raw);
    if (Number.isNaN(num)) return 0;
    return Math.max(0, Math.min(100, num));
  };

  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50/50 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
            {index + 1}
          </span>
          <span className="truncate text-sm font-semibold text-neutral-900">
            {line.name.trim() || `Workload Line ${index + 1}`}
          </span>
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
          onChange={(provider) => onUpdate(line.id, { provider })}
        />

        <Select
          label="Model"
          value={line.model}
          error={errors?.model}
          onChange={(e) => onUpdate(line.id, { model: e.target.value })}
          options={modelOptions}
        />

        <Input
          label="Requests per month"
          type="number"
          min={1}
          placeholder="e.g. 100000"
          value={line.monthlyRequests || ""}
          error={errors?.monthlyRequests}
          onChange={(e) =>
            onUpdate(line.id, {
              monthlyRequests: Math.max(0, Number(e.target.value) || 0),
            })
          }
        />

        <Input
          label="Average input tokens"
          type="number"
          min={1}
          placeholder="e.g. 1200"
          value={line.avgInputTokens || ""}
          error={errors?.avgInputTokens}
          onChange={(e) =>
            onUpdate(line.id, {
              avgInputTokens: Math.max(0, Number(e.target.value) || 0),
            })
          }
        />

        <Input
          label="Average output tokens"
          type="number"
          min={0}
          placeholder="e.g. 350"
          value={line.avgOutputTokens || ""}
          error={errors?.avgOutputTokens}
          onChange={(e) =>
            onUpdate(line.id, {
              avgOutputTokens: Math.max(0, Number(e.target.value) || 0),
            })
          }
        />

        <Select
          label="Task type"
          value={line.taskType}
          onChange={(e) =>
            onUpdate(line.id, { taskType: e.target.value as TaskType })
          }
          options={TASK_TYPE_OPTIONS}
        />

        <Select
          label="Quality requirement"
          value={line.qualityRequirement}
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
          value={line.repeatedPrefixPct}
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
          value={line.batchEligiblePct}
          error={errors?.batchEligiblePct}
          onChange={(e) =>
            onUpdate(line.id, {
              batchEligiblePct: clampPercentage(e.target.value),
            })
          }
        />
      </div>
    </div>
  );
}
