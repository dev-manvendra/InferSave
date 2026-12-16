import { Badge } from "@/components/ui/Badge";
import { WorkloadForm } from "@/components/workload/WorkloadForm";

export default function AnalyzePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:py-12">
      <div className="mb-8 space-y-2">
        <Badge variant="secondary" size="sm">
          Step 1 &middot; Workload Intake
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">
          Analyze your LLM workload
        </h1>
        <p className="max-w-2xl text-sm text-neutral-600 sm:text-base">
          Describe your AI usage in plain English or enter your workload lines
          manually to calculate current spend and optimization savings.
        </p>
      </div>

      <WorkloadForm />
    </main>
  );
}
