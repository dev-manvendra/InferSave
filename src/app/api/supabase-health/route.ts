import { connection, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  await connection();
  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase.storage.listBuckets();

    if (error) {
      console.error("Supabase connection error:", error.message);

      return NextResponse.json(
        { success: false, message: "Supabase connection failed." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Supabase connected successfully!",
      bucketCount: data?.length ?? 0,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to connect to Supabase.";

    if (message.includes("Missing Supabase environment variables")) {
      return NextResponse.json(
        {
          success: false,
          message: "Supabase environment variables are not configured.",
        },
        { status: 503 }
      );
    }

    console.error("Supabase health check failed:", error);

    return NextResponse.json(
      { success: false, message: "Unable to connect to Supabase." },
      { status: 500 }
    );
  }
}
