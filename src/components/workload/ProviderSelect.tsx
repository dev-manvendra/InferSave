"use client";

import type { FieldHighlightStatus } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { PROVIDER_OPTIONS, type ProviderId } from "@/features/workload/types";

export interface ProviderSelectProps {
  label?: string;
  labelBadge?: string;
  status?: FieldHighlightStatus;
  value: ProviderId;
  onChange: (provider: ProviderId) => void;
}

export function ProviderSelect({
  label = "Provider",
  labelBadge,
  status,
  value,
  onChange,
}: ProviderSelectProps) {
  return (
    <Select
      label={label}
      labelBadge={labelBadge}
      status={status}
      value={value}
      onChange={(e) => onChange(e.target.value as ProviderId)}
      options={PROVIDER_OPTIONS}
    />
  );
}
