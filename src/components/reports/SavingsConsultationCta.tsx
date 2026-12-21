import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatUsd } from "@/features/cost-engine/currency";

export const HIGH_SAVINGS_MONTHLY_THRESHOLD = 1_000;

const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL?.trim();

function getValidatedBookingUrl(): string | null {
  if (!bookingUrl) {
    return null;
  }

  const parsedUrl = new URL(bookingUrl);
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("NEXT_PUBLIC_BOOKING_URL must use HTTP or HTTPS.");
  }

  return parsedUrl.toString();
}

export function SavingsConsultationCta({
  monthlySavings,
}: {
  monthlySavings: number;
}) {
  if (
    !Number.isFinite(monthlySavings) ||
    monthlySavings < HIGH_SAVINGS_MONTHLY_THRESHOLD
  ) {
    return null;
  }

  const validatedBookingUrl = getValidatedBookingUrl();
  if (!validatedBookingUrl) {
    return null;
  }

  return (
    <Card
      padding="lg"
      className="flex flex-col items-start justify-between gap-4 border-emerald-200 bg-emerald-50/60 sm:flex-row sm:items-center"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight text-neutral-950">
          Explore your potential savings with Meterline
        </h2>
        <p className="text-sm text-neutral-700">
          This analysis estimates {formatUsd(monthlySavings)} in monthly
          savings. Talk with Meterline about your options.
        </p>
      </div>
      <a
        href={validatedBookingUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0"
      >
        <Button size="lg">Book a call with Meterline</Button>
      </a>
    </Card>
  );
}
