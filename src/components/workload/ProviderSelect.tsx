"use client";

import { Select } from "@/components/ui/Select";
import { PROVIDER_OPTIONS, type ProviderId } from "@/features/workload/types";

export interface ProviderSelectProps {
  label?: string;
  value: ProviderId;
  onChange: (provider: ProviderId) => void;
}

export function ProviderSelect({
  label = "Provider",
  value,
  onChange,
}: ProviderSelectProps) {
  return (
    <Select
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as ProviderId)}
      options={PROVIDER_OPTIONS}
    />
  );
}
