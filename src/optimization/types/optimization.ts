import type { CatalogRole } from "../../features/model-catalog/data/modelCatalog.ts";
import type {
  QualityRequirement,
  TaskType,
} from "../../features/workload/types.ts";

export interface ModelEndpointSummary {
  providerId: string;
  providerName: string;
  modelId: string;
  displayName: string;
  inputPricePer1M: number;
  outputPricePer1M: number;
  monthlyCost: number;
  catalogRole: CatalogRole;
  qualityTier: QualityRequirement;
  status: "active" | "preview";
}

export interface RecommendationCostDifference {
  monthlySavings: number;
  annualSavings: number;
  savingsPercentage: number;
  inputPriceDeltaPer1M: number;
  outputPriceDeltaPer1M: number;
}

export interface EstimatedSavings {
  monthlyUsd: number;
  annualUsd: number;
  percentage: number;
}

export interface ModelAlternativeRecommendation {
  currentModel: ModelEndpointSummary;
  recommendedModel: ModelEndpointSummary;
  costDifference: RecommendationCostDifference;
  estimatedSavings: EstimatedSavings;
  suitabilityExplanation: string;
  tradeOffs: string[];
}

export interface WorkloadModelRecommendationResult {
  lineId: string;
  lineName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  status: "recommended" | "already_optimal" | "unpriced";
  currentModel?: ModelEndpointSummary;
  alternatives: ModelAlternativeRecommendation[];
  message: string;
}

export type CacheEligibilityReason =
  | "ELIGIBLE"
  | "NO_REPEATED_PREFIX"
  | "UNSUPPORTED_BY_MODEL"
  | "BELOW_MIN_TOKENS"
  | "NOT_COST_EFFECTIVE"
  | "UNPRICED";

export interface CacheAdditionalCharges {
  cacheWriteCost: number;
  cacheStorageCost: number;
  total: number;
}

export interface CachingOptimizationResult {
  lineId: string;
  lineName: string;
  providerName: string;
  modelDisplayName: string;
  eligible: boolean;
  eligibilityReason: CacheEligibilityReason;
  minCacheableTokens: number;
  repeatedPrefixTokensPerRequest: number;
  estimatedCachedTokensMonthly: number;
  additionalCharges: CacheAdditionalCharges;
  netSavings: EstimatedSavings & {
    percentageOfLineSpend: number;
  };
  recommendation: string;
}

export type BatchEligibilityReason =
  | "ELIGIBLE"
  | "NO_BATCH_ELIGIBLE_REQUESTS"
  | "UNSUPPORTED_BY_MODEL"
  | "NOT_COST_EFFECTIVE"
  | "UNPRICED";

export interface BatchOptimizationResult {
  lineId: string;
  lineName: string;
  providerName: string;
  modelDisplayName: string;
  eligible: boolean;
  eligibilityReason: BatchEligibilityReason;
  batchProcessedPct: number;
  batchRequestsMonthly: number;
  realtimeRequestsMonthly: number;
  estimatedSavings: EstimatedSavings;
  tradeOffs: string[];
  recommendation: string;
}

export type RoutingEligibilityReason =
  | "ELIGIBLE"
  | "ALREADY_ECONOMICAL"
  | "STRICT_FRONTIER_ONLY"
  | "NO_CHEAPER_ROUTING_TARGET"
  | "UNPRICED";

export interface RoutingCategoryAllocation {
  category: string;
  description: string;
  trafficPct: number;
  monthlyRequests: number;
  model: ModelEndpointSummary;
}

export interface RoutingOptimizationResult {
  lineId: string;
  lineName: string;
  primaryModel: ModelEndpointSummary | null;
  routedModel: ModelEndpointSummary | null;
  eligible: boolean;
  eligibilityReason: RoutingEligibilityReason;
  proposedStrategy: string;
  modelAllocation: RoutingCategoryAllocation[];
  baselineMonthlyCost: number;
  estimatedMonthlyCost: number;
  routedTrafficPct: number;
  routedRequestsMonthly: number;
  primaryRequestsMonthly: number;
  estimatedSavings: EstimatedSavings;
  assumptions: string[];
  qualityConsiderations: string[];
  tradeOffs: string[];
  recommendation: string;
}

export type CapacityEligibilityReason =
  | "ELIGIBLE"
  | "BELOW_VOLUME_THRESHOLD"
  | "UNPRICED";

export interface CapacityOptimizationResult {
  lineId: string;
  lineName: string;
  providerName: string;
  modelDisplayName: string;
  eligible: boolean;
  eligibilityReason: CapacityEligibilityReason;
  isGuaranteed: boolean;
  monthlyTokens: number;
  eligibleSpend: number;
  recommendedTierLabel: string;
  discountPct: number;
  estimatedDiscount: EstimatedSavings;
  netCost: number;
  commitmentCaveat: string;
  estimatedSavings: EstimatedSavings;
  tradeOffs: string[];
  recommendation: string;
}

export interface OptimizationBreakdownItem {
  step: number;
  strategy:
    | "model_alternatives"
    | "tiered_routing"
    | "prompt_caching"
    | "batch_processing"
    | "committed_capacity";
  label: string;
  costBefore: number;
  costAfter: number;
  monthlySavings: number;
  annualSavings: number;
  shareOfSavingsPct: number;
}

export interface AppliedOptimizationStep {
  step: number;
  strategy:
    | "model_alternatives"
    | "tiered_routing"
    | "prompt_caching"
    | "batch_processing"
    | "committed_capacity";
  label: string;
  applied: boolean;
  reason: string;
  costBefore: number;
  costAfter: number;
  monthlySavings: number;
  annualSavings: number;
}

export interface WorkloadOptimizationLineSummary {
  lineId: string;
  lineName: string;
  baselineMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  hasApplicableOptimizations: boolean;
  steps: AppliedOptimizationStep[];
  modelRecommendations: WorkloadModelRecommendationResult;
  caching: CachingOptimizationResult;
  batch: BatchOptimizationResult;
  routing: RoutingOptimizationResult;
  capacity: CapacityOptimizationResult;
}

export interface WorkloadOptimizationSummary {
  catalogVerifiedAt: string;
  documentedOrder: string[];
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  totalSavingsPct: number;
  breakdown: OptimizationBreakdownItem[];
  lines: WorkloadOptimizationLineSummary[];
  highSavingsEligible: boolean;
}
