
import "server-only";

import { randomUUID } from "node:crypto";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { costOptimizationReportSchema } from "../schemas/report-schema";
import type { CostOptimizationReport } from "../types/report";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL;

export interface SaveReportResult {
    id: string;
    publicId: string;
    publicUrl: string;
}

export async function saveReport(
    reportInput: CostOptimizationReport
): Promise<SaveReportResult> {

    const report = costOptimizationReportSchema.parse(reportInput);


    const publicId = randomUUID();
    const supabase = getSupabaseServerClient();

    const { data, error } = await supabase
        .from("reports")
        .insert({
            public_id: publicId,
            report_data: report,
        })
        .select("id, public_id")
        .single();

    if (error || !data) {
        console.error("Report persistence failed:", error?.message);
        throw new Error("Unable to save report.");
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");


    if (!baseUrl) {
        throw new Error("Application URL is not configured.");
    }

    return {
        id: data.id,
        publicId: data.public_id,
        publicUrl: `${baseUrl}/report/${data.public_id}`,
    };
}
