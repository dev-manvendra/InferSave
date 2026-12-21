
import { connection, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
    await connection();
    try {
        const supabase = getSupabaseServerClient();
        const [reportsResult, leadsResult] = await Promise.all([
            supabase.from("reports").select("id", { count: "exact", head: true }),
            supabase.from("leads").select("id", { count: "exact", head: true }),
        ]);

        if (reportsResult.error || leadsResult.error) {
            console.error(
                "Database check failed:",
                reportsResult.error?.message,
                leadsResult.error?.message
            );

            return NextResponse.json(
                { success: false, message: "Database access failed." },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Supabase database connected successfully!",
            tables: {
                reports: reportsResult.count,
                leads: leadsResult.count,
            },
        });
    } catch (error) {
        console.error("Database health check failed:", error);

        return NextResponse.json(
            { success: false, message: "Database connection failed." },
            { status: 500 }
        );
    }
}
