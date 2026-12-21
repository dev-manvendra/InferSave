import "server-only";

import { connection } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { costOptimizationReportSchema } from "../schemas/report-schema";
import type { CostOptimizationReport } from "../types/report";

export const PUBLIC_REPORT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface SavedReport {
  id: string;
  publicId: string;
  report: CostOptimizationReport;
}

export async function getReportByPublicId(
  publicId: string
): Promise<SavedReport | null> {
  await connection();

  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, public_id, report_data")
    .eq("public_id", publicId)
    .maybeSingle();

  if (error) {
    console.error("Public report lookup failed:", error.message);
    throw new Error("Unable to load report.");
  }

  if (!data) {
    return null;
  }

  return {
    id: String(data.id),
    publicId: String(data.public_id),
    report: costOptimizationReportSchema.parse(data.report_data),
  };
}
