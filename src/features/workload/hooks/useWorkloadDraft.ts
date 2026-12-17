"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  MODELS_BY_PROVIDER,
  type ProviderId,
  type WorkloadDraft,
  type WorkloadLineItem,
} from "../types";

const STORAGE_KEY = "infersafe:workload-draft:v1";
const DRAFT_EVENT = "infersafe:workload-draft-change";

const DEFAULT_DRAFT: WorkloadDraft = {
  description: "",
  lines: [
    {
      id: "line-default-1",
      name: "Workload 1",
      provider: "openai",
      model: MODELS_BY_PROVIDER.openai[0].value,
      monthlyRequests: 100_000,
      avgInputTokens: 1_200,
      avgOutputTokens: 350,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixPct: 40,
      batchEligiblePct: 0,
      inferredFields: [],
      missingFields: [],
      confidence: "high",
      clarifications: [],
    },
  ],
};

const createLineId = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

export const createEmptyLine = (index = 1): WorkloadLineItem => {
  const defaultProvider: ProviderId = "openai";
  return {
    id: createLineId(),
    name: `Workload ${index}`,
    provider: defaultProvider,
    model: MODELS_BY_PROVIDER[defaultProvider][0].value,
    monthlyRequests: 100_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 40,
    batchEligiblePct: 0,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
  };
};

function isValidStoredDraft(value: unknown): value is WorkloadDraft {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<WorkloadDraft>;
  return (
    typeof candidate.description === "string" && Array.isArray(candidate.lines)
  );
}

let cachedRaw: string | null = null;
let cachedParsed: WorkloadDraft = DEFAULT_DRAFT;

function getClientSnapshot(): WorkloadDraft {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      cachedRaw = null;
      cachedParsed = DEFAULT_DRAFT;
      return cachedParsed;
    }
    if (raw !== cachedRaw) {
      const parsed: unknown = JSON.parse(raw);
      cachedRaw = raw;
      cachedParsed = isValidStoredDraft(parsed) ? parsed : DEFAULT_DRAFT;
    }
    return cachedParsed;
  } catch {
    return DEFAULT_DRAFT;
  }
}

function getServerSnapshot(): WorkloadDraft {
  return DEFAULT_DRAFT;
}

function subscribeToDraft(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(DRAFT_EVENT, callback);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DRAFT_EVENT, callback);
  };
}

function writeDraft(next: WorkloadDraft) {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedParsed = next;
  } catch {
    // Ignore storage quota/availability errors.
  }
  window.dispatchEvent(new Event(DRAFT_EVENT));
}

const emptySubscribe = () => () => {};

export function useWorkloadDraft() {
  const draft = useSyncExternalStore(
    subscribeToDraft,
    getClientSnapshot,
    getServerSnapshot
  );
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const setDescription = useCallback(
    (description: string) => {
      writeDraft({ ...getClientSnapshot(), description });
    },
    []
  );

  const setLines = useCallback((lines: WorkloadLineItem[]) => {
    writeDraft({ ...getClientSnapshot(), lines });
  }, []);

  const addLine = useCallback(() => {
    const current = getClientSnapshot();
    writeDraft({
      ...current,
      lines: [...current.lines, createEmptyLine(current.lines.length + 1)],
    });
  }, []);

  const removeLine = useCallback((id: string) => {
    const current = getClientSnapshot();
    writeDraft({
      ...current,
      lines: current.lines.filter((line) => line.id !== id),
    });
  }, []);

  const updateLine = useCallback(
    (id: string, patch: Partial<WorkloadLineItem>) => {
      const current = getClientSnapshot();
      writeDraft({
        ...current,
        lines: current.lines.map((line) => {
          if (line.id !== id) return line;
          const nextProvider = patch.provider ?? line.provider;
          const providerChanged =
            patch.provider && patch.provider !== line.provider;
          const nextModel = providerChanged
            ? MODELS_BY_PROVIDER[nextProvider][0].value
            : (patch.model ?? line.model);
          const updatedKeys = Object.keys(patch);
          const nextMissing = (line.missingFields ?? []).filter(
            (field) =>
              !updatedKeys.includes(field) ||
              patch[field as keyof WorkloadLineItem] === null
          );
          const nextInferred = (line.inferredFields ?? []).filter(
            (field) => !updatedKeys.includes(field)
          );
          return {
            ...line,
            ...patch,
            model: nextModel,
            missingFields: nextMissing,
            inferredFields: nextInferred,
          };
        }),
      });
    },
    []
  );

  const resetDraft = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedRaw = null;
      cachedParsed = DEFAULT_DRAFT;
    } catch {
      // Ignore storage errors.
    }
    window.dispatchEvent(new Event(DRAFT_EVENT));
  }, []);

  return {
    draft,
    isHydrated,
    setDescription,
    setLines,
    addLine,
    removeLine,
    updateLine,
    resetDraft,
  };
}
