import Link from "next/link";
import { InferSafeLogo } from "./Navbar";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-neutral-200 bg-neutral-50/70">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3 sm:col-span-2">
            <Link href="/" className="inline-block">
              <InferSafeLogo />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-neutral-600">
              Free, public-facing LLM cost optimization with AI-powered intake,
              deterministic pricing math, and privacy-safe shareable reports.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-neutral-900 uppercase">
              Product
            </h3>
            <ul className="space-y-2 text-sm text-neutral-600">
              <li>
                <Link href="/analyze" className="hover:text-neutral-950">
                  Analyze your LLM costs
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-neutral-950">
                  How it works
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-neutral-950">
                  Optimization features
                </Link>
              </li>
              <li>
                <Link href="/#providers" className="hover:text-neutral-950">
                  Supported providers
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-neutral-900 uppercase">
              Trust &amp; Design
            </h3>
            <ul className="space-y-2 text-sm text-neutral-600">
              <li>No account required</li>
              <li>Deterministic cost engine</li>
              <li>Privacy-safe reports</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-neutral-200 pt-6 text-xs text-neutral-500 sm:flex-row sm:items-center">
          <span>&copy; 2026 InferSafe. All rights reserved.</span>
          <span>Transparent LLM spend analysis &amp; optimization</span>
        </div>
      </div>
    </footer>
  );
}
