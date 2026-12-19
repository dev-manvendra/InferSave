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
