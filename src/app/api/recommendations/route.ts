
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const PRODUCT_FIELDS = `
  id,
  name,
  description,
  price,
  image_url,
  product_type,
  specifications,
  energy_saving,
  category:categories(name)
`;

const MODEL_PRODUCT_FIELDS = `
  id,
  name,
  description,
  price,
  image_url,
  product_type,
  specifications,
  energy_saving,
  category:categories(name)
`;

// Return active products for the recommendation semantic worker.
export async function GET() {
  try {
    const supabase = await createClient();

    if (!supabase) {
  return NextResponse.json(
    { error: "Unable to initialise Supabase client." },
    { status: 500 }
  );
}

    const { data: products, error } = await supabase
      .from("products")
      .select(PRODUCT_FIELDS)
      .eq("is_active", true)
      .order("name");

    if (error) {
      console.error("Product catalogue error:", error);
      return NextResponse.json(
        { error: "Could not load products." },
        { status: 500 }
      );
    }

    return NextResponse.json({ products: products ?? [] });
  } catch (error) {
    console.error("Catalogue error:", error);

    return NextResponse.json(
      { error: "Could not load product catalogue." },
      { status: 500 }
    );
  }
}

// Send semantically filtered products to the neural network.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { answers, candidateIds } = body;

    if (
      !Array.isArray(answers) ||
      answers.length !== 11 ||
      !answers.every((answer) => typeof answer === "string")
    ) {
      return NextResponse.json(
        { error: "Exactly 11 valid quiz answers are required." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(candidateIds) ||
      candidateIds.length === 0 ||
      !candidateIds.every((id) => typeof id === "string")
    ) {
      return NextResponse.json(
        { error: "Valid candidate product IDs are required." },
        { status: 400 }
      );
    }

    const apiUrl = process.env.SUITABILITY_API_URL;
    const apiKey = process.env.SUITABILITY_API_KEY;

    if (!apiUrl || !apiKey) {
      return NextResponse.json(
        { error: "Recommendation service is not configured." },
        { status: 500 }
      );
    }

    const supabase = await createClient();

    if (!supabase) {
  return NextResponse.json(
    { error: "Unable to initialise Supabase client." },
    { status: 500 }
  );
}

    const uniqueIds = [...new Set(candidateIds)];

    const { data: products, error } = await supabase
      .from("products")
      .select(MODEL_PRODUCT_FIELDS)
      .eq("is_active", true)
      .in("id", uniqueIds);

    if (error) {
      console.error("Candidate product error:", error);

      return NextResponse.json(
        { error: "Could not retrieve candidate products." },
        { status: 500 }
      );
    }

    if (!products || products.length === 0) {
      return NextResponse.json(
        { error: "No eligible candidate products were found." },
        { status: 404 }
      );
    }

    const modelResponse = await fetch(
      `${apiUrl.replace(/\/$/, "")}/predict`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          answers,
          products,
        }),
        cache: "no-store",
      }
    );

    if (!modelResponse.ok) {
      const errorText = await modelResponse.text();

      console.error("Neural network error:", errorText);

      return NextResponse.json(
        { error: "The recommendation model could not process your request." },
        { status: 502 }
      );
    }

    const result = await modelResponse.json();

    return NextResponse.json(result);
  } catch (error) {
    console.error("Recommendation API error:", error);

    return NextResponse.json(
      { error: "An unexpected recommendation error occurred." },
      { status: 500 }
    );
  }
}

