import { useId, type ComponentPropsWithRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

import type { FieldHighlightStatus } from "./Input";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends ComponentPropsWithRef<"select"> {
  label?: string;
  labelBadge?: string;
  status?: FieldHighlightStatus;
  error?: string;
  hint?: string;
  placeholder?: string;
  options?: SelectOption[];
}

export function Select({
  id,
  label,
  labelBadge,
  status = "default",
  error,
  hint,
  placeholder,
  options,
  children,
  className,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const messageId = `${selectId}-message`;
  const hasMessage = Boolean(error || hint);

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={selectId}
            className="block text-sm font-medium text-neutral-800"
          >
            {label}
          </label>
          {labelBadge && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                status === "missing"
                  ? "bg-amber-100 text-amber-800"
                  : status === "inferred"
                    ? "bg-sky-100 text-sky-800"
                    : "bg-neutral-100 text-neutral-700"
              )}
            >
              {labelBadge}
            </span>
          )}
        </div>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          className={cn(
            "h-10 w-full cursor-pointer appearance-none rounded-md border bg-white pr-9 pl-3 text-sm text-neutral-900 transition-colors duration-150 focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:opacity-60 sm:h-9",
            error
              ? "border-red-500 focus:border-red-600 focus:ring-red-500/15"
              : status === "missing"
                ? "border-amber-400 bg-amber-50/30 hover:border-amber-500 focus:border-amber-600 focus:ring-amber-500/15"
                : status === "inferred"
                  ? "border-sky-300 bg-sky-50/20 hover:border-sky-400 focus:border-sky-600 focus:ring-sky-500/15"
                  : "border-neutral-300 hover:border-neutral-400 focus:border-neutral-900 focus:ring-neutral-900/10",
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {option.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-neutral-500"
          aria-hidden
        />
      </div>
      {hasMessage && (
        <p
          id={messageId}
          className={cn(
            "text-xs",
            error ? "text-red-600" : "text-neutral-500"
          )}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
