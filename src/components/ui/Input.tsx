import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends ComponentPropsWithRef<"input"> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({
  id,
  label,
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
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-neutral-800"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={hasMessage ? messageId : undefined}
        className={cn(
          "h-9 w-full rounded-md border bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:opacity-60",
          error
            ? "border-red-500 focus:border-red-600"
            : "border-neutral-300 focus:border-neutral-900",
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
