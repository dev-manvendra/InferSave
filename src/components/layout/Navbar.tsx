import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function InferSafeLogo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4.5 w-4.5"
          aria-hidden="true"
        >
          <path
            d="M12 2.5L4.5 5.75V11.5C4.5 16.45 7.7 20.95 12 22.25C16.3 20.95 19.5 16.45 19.5 11.5V5.75L12 2.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9 12.25L11.15 14.4L15.25 9.75"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-base font-semibold tracking-tight text-neutral-950">
        InferSafe
      </span>
    </span>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/90 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="focus:outline-none">
          <InferSafeLogo />
        </Link>

        <div className="hidden items-center gap-7 text-sm font-medium text-neutral-600 md:flex">
          <Link
            href="/#how-it-works"
            className="transition-colors hover:text-neutral-950"
          >
            How it works
          </Link>
          <Link
            href="/#features"
            className="transition-colors hover:text-neutral-950"
          >
            Features
          </Link>
          <Link
            href="/#providers"
            className="transition-colors hover:text-neutral-950"
          >
            Providers
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/analyze">
            <Button size="sm">
              <span className="sm:hidden">Analyze costs</span>
              <span className="hidden sm:inline">Analyze your LLM costs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </nav>
    </header>
  );
}
