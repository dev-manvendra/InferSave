import { useId, type ComponentPropsWithRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends ComponentPropsWithRef<"select"> {
  label?: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  options?: SelectOption[];
}

export function Select({
  id,
  label,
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
        <label
          htmlFor={selectId}
          className="block text-sm font-medium text-neutral-800"
        >
          {label}
        </label>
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
