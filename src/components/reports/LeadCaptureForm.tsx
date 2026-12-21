"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

const MONTHLY_SPEND_OPTIONS = [
  { value: "under_100", label: "Under $100" },
  { value: "100_999", label: "$100–$999" },
  { value: "1000_4999", label: "$1,000–$4,999" },
  { value: "5000_19999", label: "$5,000–$19,999" },
  { value: "20000_plus", label: "$20,000 or more" },
];

export function LeadCaptureForm({ reportPublicId }: { reportPublicId: string }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    setIsSubmitting(true);
    setError(null);
    setIsSaved(false);

    const formData = new FormData(form);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          company: formData.get("company"),
          role: formData.get("role"),
          monthlySpendBand: formData.get("monthlySpendBand") || null,
          reportPublicId,
          emailReportRequested: formData.get("emailReportRequested") === "on",
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | {
            error?: string;
            reportEmailSent?: boolean;
            code?: string;
            databaseCode?: string;
          }
        | null;

      if (!response.ok) {
        const message =
          result?.error ??
          `Unable to submit your details (HTTP ${response.status}). Please try again later.`;
        const diagnosticCode = result?.code
          ? ` Reference: ${result.code}${result.databaseCode ? ` (${result.databaseCode})` : ""}.`
          : "";
        throw new Error(
          `${message}${diagnosticCode}`
        );
      }

      setIsSaved(true);
      setSuccessMessage(
        result?.reportEmailSent
          ? "Your details were saved and the report link was emailed to you."
          : "Your details and preferences have been saved."
      );
      form.reset();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save your details. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding="lg" className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-neutral-950">
          Get in touch about your LLM costs
        </h2>
        <p className="text-sm text-neutral-600">
          Share your email if you&apos;d like us to follow up. This is optional;
          your report is available without submitting this form.
        </p>
      </div>

      {isSaved ? (
        <p
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {successMessage}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
            <Input
              label="Company (optional)"
              name="company"
              autoComplete="organization"
              maxLength={150}
            />
            <Input
              label="Role (optional)"
              name="role"
              autoComplete="organization-title"
              maxLength={100}
            />
            <Select
              label="Monthly LLM spend (optional)"
              name="monthlySpendBand"
              options={MONTHLY_SPEND_OPTIONS}
              placeholder="Select a range"
            />
          </div>

          <label className="flex items-start gap-2 text-sm text-neutral-700">
            <input
              className="mt-1 h-4 w-4 rounded border-neutral-300 accent-emerald-700"
              type="checkbox"
              name="emailReportRequested"
            />
            <span>
              I&apos;d also like to receive this report by email.
              <span className="mt-0.5 block text-xs text-neutral-500">
                If selected, we&apos;ll email you a link to this report.
              </span>
            </span>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {error}
            </p>
          )}

          <Button type="submit" isLoading={isSubmitting}>
            {isSubmitting ? "Saving..." : "Submit details"}
          </Button>
        </form>
      )}
    </Card>
  );
}
