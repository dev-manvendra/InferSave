import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";

export type FieldHighlightStatus = "default" | "inferred" | "missing";

export interface InputProps extends ComponentPropsWithRef<"input"> {
  label?: string;
  labelBadge?: string;
  status?: FieldHighlightStatus;
  error?: string;
  hint?: string;
}

export function Input({
  id,
  label,
  labelBadge,
  status = "default",
  error,
  hint,
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const hasMessage = Boolean(error || hint);

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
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
      <input
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={hasMessage ? messageId : undefined}
        className={cn(
          "h-10 w-full rounded-md border bg-white px-3 text-sm text-neutral-900 transition-colors duration-150 placeholder:text-neutral-400 focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:opacity-60 sm:h-9",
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
      />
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
