"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";

interface ReportShareActionsProps {
  title: string;
  text: string;
  url?: string;
}

const emptySubscribe = () => () => {};

function getCanShareSnapshot(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

function getReportUrl(url?: string): string {
  const reportUrl = new URL(url ?? window.location.href, window.location.origin);
  reportUrl.search = "";
  reportUrl.hash = "";
  return reportUrl.toString();
}

export function ReportShareActions({
  title,
  text,
  url,
}: ReportShareActionsProps) {
  const canShareNatively = useSyncExternalStore(
    emptySubscribe,
    getCanShareSnapshot,
    () => false
  );
  const [feedback, setFeedback] = useState("");

  async function copyReportLink() {
    setFeedback("");
    try {
      await navigator.clipboard.writeText(getReportUrl(url));
      setFeedback("Report link copied.");
    } catch {
      setFeedback("Could not copy the report link. Please copy it from the address bar.");
    }
  }

  function shareOnLinkedIn() {
    const reportUrl = getReportUrl(url);
    const shareUrl = new URL(
      "https://www.linkedin.com/sharing/share-offsite/"
    );
    shareUrl.searchParams.set("url", reportUrl);
    window.open(shareUrl.toString(), "_blank", "noopener,noreferrer");
  }

  function shareOnX() {
    const reportUrl = getReportUrl(url);
    const shareUrl = new URL("https://x.com/intent/post");
    shareUrl.searchParams.set("text", text);
    shareUrl.searchParams.set("url", reportUrl);
    window.open(shareUrl.toString(), "_blank", "noopener,noreferrer");
  }

  async function shareNatively() {
    if (!navigator.share) return;

    setFeedback("");
    try {
      await navigator.share({
        title,
        text,
        url: getReportUrl(url),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setFeedback("Could not open the native sharing menu.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={copyReportLink}>
          Copy report link
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={shareOnLinkedIn}>
          Share on LinkedIn
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={shareOnX}>
          Share on X
        </Button>
        {canShareNatively && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={shareNatively}
          >
            More sharing options
          </Button>
        )}
      </div>
      <p role="status" aria-live="polite" className="min-h-4 text-xs text-neutral-600">
        {feedback}
      </p>
    </div>
  );
}
