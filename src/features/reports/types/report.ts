import type {
  ProviderId,
  QualityRequirement,
  TaskType,
} from "../../workload/types.ts";

export interface ReportMetadata {
  reportId: string;
  createdAt: string;
  pricingDataVersion: string;
}

export interface ReportWorkloadEntry {
  lineId: string;
  name: string;
  provider: ProviderId;
  providerName: string;
  model: string;
  modelDisplayName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  monthlyRequests: number;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
}

export interface ReportUsageEntry {
  lineId: string;
  avgInputTokens: number;
  avgOutputTokens: number;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  totalMonthlyTokens: number;
}

export interface ReportUsageSection {
  totalMonthlyRequests: number;
  totalMonthlyInputTokens: number;
  totalMonthlyOutputTokens: number;
  totalMonthlyTokens: number;
  byLine: ReportUsageEntry[];
}

export interface ReportBaselineLineCost {
  lineId: string;
  monthlyCost: number;
  annualCost: number;
  costPerRequest: number;
}

export interface ReportBaselineSection {
  currentMonthlyCost: number;
  currentAnnualCost: number;
  blendedCostPerRequest: number;
  byLine: ReportBaselineLineCost[];
}

export interface ReportModelRecommendationSummary {
  lineId: string;
  lineName: string;
  currentModel: string;
  recommendedModel: string | null;
  recommendedProvider: string | null;
  recommendedMonthlyCost: number | null;
  monthlySavings: number;
  annualSavings: number;
  suitabilityExplanation: string;
  tradeOffs: string[];
}

export interface ReportStrategySummary {
  lineId: string;
  lineName: string;
  caching: {
    eligible: boolean;
    monthlySavings: number;
    recommendation: string;
  };
  batch: {
    eligible: boolean;
    batchProcessedPct: number;
    monthlySavings: number;
    recommendation: string;
  };
  routing: {
    eligible: boolean;
    proposedStrategy: string;
    monthlySavings: number;
    recommendation: string;
  };
  committedCapacity: {
    eligible: boolean;
    isGuaranteed: boolean;
    discountPct: number;
    monthlySavings: number;
    caveat: string;
  };
}

export interface ReportOptimizationSection {
  documentedOrder: string[];
  recommendedModels: ReportModelRecommendationSummary[];
  strategies: ReportStrategySummary[];
}

export interface ReportIndividualSaving {
  step: number;
  strategy:
    | "model_alternatives"
    | "tiered_routing"
    | "prompt_caching"
    | "batch_processing"
    | "committed_capacity";
  label: string;
  monthlySavings: number;
  annualSavings: number;
  shareOfSavingsPct: number;
}

export interface ReportSavingsSection {
  individual: ReportIndividualSaving[];
  combined: {
    monthlySavings: number;
    annualSavings: number;
    savingsPct: number;
  };
}

export interface ReportFinalResultSection {
  optimizedMonthlyCost: number;
  optimizedAnnualCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  highSavingsEligible: boolean;
}

export interface ReportPricingReference {
  providerId: string;
  providerName: string;
  modelId: string;
  displayName: string;
  inputPricePer1M: number;
  outputPricePer1M: number;
  cachedInputPricePer1M: number | null;
  batchInputPricePer1M: number | null;
  batchOutputPricePer1M: number | null;
  sourceUrl: string;
}

export interface ReportAssumptionsSection {
  optimizationOrder: string[];
  routingAssumptions: string[];
  committedCapacityCaveat: string;
  notes: string[];
}

export interface CostOptimizationReport {
  metadata: ReportMetadata;
  workload: ReportWorkloadEntry[];
  usage: ReportUsageSection;
  baseline: ReportBaselineSection;
  optimization: ReportOptimizationSection;
  savings: ReportSavingsSection;
  finalResult: ReportFinalResultSection;
  assumptions: ReportAssumptionsSection;
  pricingReferences: ReportPricingReference[];
}
