import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { runProspector } from "@/lib/prospector";

function sanitize(input: string): string {
  return input.replace(/[^a-zA-Z\s]/g, "").trim().slice(0, 50);
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate using the request cookies
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {},
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse and validate input
    const body = await request.json();
    const businessType = sanitize(body.businessType || "");
    const location = sanitize(body.location || "");

    if (!businessType || !location) {
      return NextResponse.json(
        { error: "Business type and location are required" },
        { status: 400 }
      );
    }

    // Rate limiting: check searches today using service role
    const serviceClient = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count } = await serviceClient
      .from("searches")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", today.toISOString());

    const limit = parseInt(process.env.RATE_LIMIT_PER_DAY || "10");

    if ((count ?? 0) >= limit) {
      return NextResponse.json(
        { error: `Daily search limit reached (${limit}/day)` },
        { status: 429 }
      );
    }

    // Run the prospector
    const prospects = await runProspector(businessType, location);

    const hotCount = prospects.filter((p) => p.score === "hot").length;

    // Save to Supabase
    await serviceClient.from("searches").insert({
      user_id: user.id,
      business_type: businessType,
      location,
      result_count: prospects.length,
      hot_count: hotCount,
      prospects,
    });

    return NextResponse.json({ prospects });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
