
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase is not configured." },
        { status: 503 }
      );
    }

    const body: unknown = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid stock request." },
        { status: 400 }
      );
    }

    const productIds = (body as Record<string, unknown>).productIds;

    if (
      !Array.isArray(productIds) ||
      productIds.length < 1 ||
      productIds.length > 50 ||
      !productIds.every(
        (id) =>
          typeof id === "string" && UUID_PATTERN.test(id)
      )
    ) {
      return NextResponse.json(
        { error: "Invalid product IDs." },
        { status: 400 }
      );
    }

    const uniqueIds = [...new Set(productIds)];

    const { data, error } = await supabase
      .from("products")
      .select("id, stock_quantity, is_active, image_url")
      .in("id", uniqueIds);

    if (error) {
      console.error("Basket stock lookup failed:", error);

      return NextResponse.json(
        { error: "Could not check product availability." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      products: data ?? [],
    });
  } catch (error) {
    console.error("Basket stock API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

