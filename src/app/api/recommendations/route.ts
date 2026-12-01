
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

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number | string | null;
  image_url: string | null;
  product_type?: string | null;
  specifications?: string | null;
  energy_saving?: string | null;
  category:
    | { name: string }[]
    | { name: string }
    | null;
};

type SemanticScore = {
  id: string;
  semantic_score: number;
};

type RecommendedProduct = Product & {
  suitability_score: number;
};

const PRIORITY_CATEGORIES: Record<string, string[]> = {
  "Reduce heating costs": [
    "Heating & Insulation",
    "Smart Energy",
  ],

  "Reduce electricity usage": [
    "Lighting",
    "Smart Energy",
    "Kitchen Appliances",
  ],

  "Improve insulation": [
    "Heating & Insulation",
  ],

  "Reduce water usage": [
    "Water Saving",
  ],

  "Make my home more energy efficient": [
    "Heating & Insulation",
    "Lighting",
    "Smart Energy",
    "Water Saving",
    "Kitchen Appliances",
  ],
};

const BUDGET_LIMITS: Record<string, number> = {
  "Under £20": 20,
  "£20–£50": 50,
  "£50–£100": 100,
  "£100+": Infinity,
  "No fixed budget": Infinity,
};

const KEYWORDS = {
  heating: [
    "thermostat",
    "radiator",
    "heating control",
    "heating controller",
    "pipe insulation",
    "loft insulation",
    "draught excluder",
    "draft excluder",
    "heat retention",
    "thermal curtain",
    "hot water cylinder jacket",
    "radiator reflector",
    "thermostatic radiator valve",
  ],

  insulation: [
    "insulation",
    "draught",
    "draft",
    "heat retention",
    "thermal curtain",
    "window insulation",
    "pipe insulation",
    "loft insulation",
    "wall insulation",
    "radiator reflector",
    "door seal",
    "window seal",
  ],

  electricity: [
    "energy monitoring",
    "power monitoring",
    "power metering",
    "electricity monitoring",
    "electricity usage",
    "electricity consumption",
    "power consumption",
    "power meter",
    "smart plug",
    "solar powered",
    "solar-powered",
    "low wattage",
    "energy monitor",
    "energy efficient",
    "energy-efficient",
    "energy saving",
    "energy-saving",
    "low energy",
    "efficient lighting",
  ],

  water: [
    "water saving",
    "water-saving",
    "flow limiter",
    "flow limiting",
    "flow restrictor",
    "water efficient",
    "water efficiency",
    "eco flow",
    "low flow",
    "water saver",
    "cistern displacer",
    "shower regulator",
    "tap aerator",
    "water butt",
    "rainwater harvesting",
  ],

  generalEnergy: [
    "energy efficient",
    "energy-saving",
    "energy saving",
    "low energy",
    "energy monitoring",
    "power monitoring",
    "power metering",
    "electricity monitoring",
    "electricity usage",
    "electricity consumption",
    "power consumption",
    "power meter",
    "solar powered",
    "solar-powered",
    "insulation",
    "thermostat",
    "led",
    "radiator reflector",
    "draught",
    "draft",
    "heat retention",
    "smart plug",
    "smart switch",
    "motion sensor",
    "pir sensor",
    "low wattage",
  ],
};

function getProductText(product: Product): string {
  return [
    product.name,
    product.description,
    product.product_type,
    product.specifications,
    product.energy_saving,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function hasRelevantKeyword(
  productText: string,
  priority: string,
  category: string
): boolean {
  let keywords: string[] = [];

  if (priority === "Reduce heating costs") {
    keywords = KEYWORDS.heating;
  } else if (priority === "Improve insulation") {
    keywords = KEYWORDS.insulation;
  } else if (priority === "Reduce electricity usage") {
    if (!PRIORITY_CATEGORIES[priority].includes(category)) {
      return false;
    }

    if (/\bled\b/.test(productText)) {
      return true;
    }

    keywords = KEYWORDS.electricity;
  } else if (priority === "Reduce water usage") {
    keywords = KEYWORDS.water;
  } else if (
    priority === "Make my home more energy efficient"
  ) {
    const generalMatch = KEYWORDS.generalEnergy.some(
      (keyword) => {
        if (keyword === "led") {
          return /\bled\b/.test(productText);
        }

        return productText.includes(keyword);
      }
    );

    const hotWaterEnergyTerms = [
      "hot water consumption",
      "hot-water consumption",
      "water heating energy",
      "energy used to heat water",
      "energy required to heat water",
      "water heating costs",
      "hot water energy",
      "heating water",
      "reduce energy for water heating",
      "reduces water-heating energy",
    ];

    const hotWaterEnergyMatch = hotWaterEnergyTerms.some(
      (term) => productText.includes(term)
    );

    return generalMatch || hotWaterEnergyMatch;
  }

  return keywords.some((keyword) => {
    if (keyword === "led") {
      return /\bled\b/.test(productText);
    }

    return productText.includes(keyword);
  });
}

function hasRenterInstallationBarrier(
  productText: string
): boolean {
  const installationTerms = [
    "permanent installation",
    "requires permanent installation",
    "structural modification",
    "structural modifications",
    "requires landlord permission",
    "loft insulation installation",
    "wall insulation installation",
    "professional installation required",
  ];

  return installationTerms.some((term) =>
    productText.includes(term)
  );
}

function passesSuitabilityFilters(
  product: Product,
  answers: string[]
): boolean {
  const priority = answers[9];
  const budget = answers[10];
  const ownership = answers[2];

  const category = Array.isArray(product.category)
    ? product.category[0]?.name?.trim() ?? ""
    : product.category?.name?.trim() ?? "";

  const allowedCategories = PRIORITY_CATEGORIES[priority] ?? [];

  // Check the product category.
  if (!allowedCategories.includes(category)) {
    return false;
  }

  // Check whether the product relates to the selected priority.
  const productText = getProductText(product);

  if (!hasRelevantKeyword(productText, priority, category)) {
    return false;
  }

  // Check the product price against the selected budget.
  const price = Number(product.price);
  const budgetLimit = BUDGET_LIMITS[budget];

  if (
    !Number.isFinite(price) ||
    price < 0 ||
    budgetLimit === undefined ||
    price > budgetLimit
  ) {
    return false;
  }

  // Exclude products with explicit installation barriers for renters.
  if (
    ownership.toLowerCase() === "rent" &&
    hasRenterInstallationBarrier(productText)
  ) {
    return false;
  }

  return true;
}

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

// Filter candidate products before sending them to the neural network.
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const { answers, candidateIds, semanticScores } = body;

    // Validate quiz answers.
    if (
      !Array.isArray(answers) ||
      answers.length !== 11 ||
      !answers.every(
        (answer: unknown) => typeof answer === "string"
      )
    ) {
      return NextResponse.json(
        { error: "Exactly 11 valid quiz answers are required." },
        { status: 400 }
      );
    }

    // Validate candidate product IDs.
    if (
      !Array.isArray(candidateIds) ||
      candidateIds.length === 0 ||
      !candidateIds.every(
        (id: unknown) => typeof id === "string"
      )
    ) {
      return NextResponse.json(
        { error: "Valid candidate product IDs are required." },
        { status: 400 }
      );
    }

    // Validate semantic scores.
    if (
      !Array.isArray(semanticScores) ||
      semanticScores.length === 0 ||
      !semanticScores.every(
        (item: unknown) =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as { id?: unknown }).id === "string" &&
          typeof (item as { semantic_score?: unknown }).semantic_score === "number" &&
          Number.isFinite(
            (item as { semantic_score: number }).semantic_score
          )
      )
    ) {
      return NextResponse.json(
        { error: "Valid semantic scores are required." },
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

    const semanticScoreMap = new Map<string, number>(
      (semanticScores as SemanticScore[]).map((item) => [
        item.id,
        item.semantic_score,
      ])
    );

    // Retrieve candidate products from Supabase.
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

    // Apply existing category, keyword, budget and renter filters.
    // Restore semantic order after the Supabase query.
    const eligibleProducts = (products as Product[])
      .filter((product) =>
        passesSuitabilityFilters(product, answers)
      )
      .sort(
        (a, b) =>
          candidateIds.indexOf(String(a.id)) -
          candidateIds.indexOf(String(b.id))
      );

    if (eligibleProducts.length === 0) {
      return NextResponse.json(
        {
          error:
            "No products matched your priority, budget and household requirements. Try changing your quiz answers or budget.",
        },
        { status: 404 }
      );
    }

    // Send only eligible products to the neural network.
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
          products: eligibleProducts,
        }),
        cache: "no-store",
      }
    );

    if (!modelResponse.ok) {
      const errorText = await modelResponse.text();

      console.error("Neural network error:", errorText);

      return NextResponse.json(
        {
          error:
            "The recommendation model could not process your request.",
        },
        { status: 502 }
      );
    }

    const result = await modelResponse.json();

    // Combine semantic relevance and household suitability.
    const recommendations: RecommendedProduct[] =
      Array.isArray(result.recommendations)
        ? result.recommendations
        : [];

    const eligibleSemanticScores = eligibleProducts
      .map((product) =>
        semanticScoreMap.get(String(product.id))
      )
      .filter(
        (score): score is number =>
          typeof score === "number" &&
          Number.isFinite(score)
      );

    if (eligibleSemanticScores.length === 0) {
      return NextResponse.json(
        {
          error: "Semantic scores could not be matched to eligible products.",
        },
        { status: 400 }
      );
    }

    const minSemanticScore = Math.min(
      ...eligibleSemanticScores
    );

    const maxSemanticScore = Math.max(
      ...eligibleSemanticScores
    );

    const rankedRecommendations = recommendations
      .map((product) => {
        const semanticScore = semanticScoreMap.get(
          String(product.id)
        );

        const normalisedSemanticScore =
          semanticScore === undefined
            ? 0
            : maxSemanticScore === minSemanticScore
              ? 0.5
              : (semanticScore - minSemanticScore) /
                (maxSemanticScore - minSemanticScore);

        const combinedScore =
          0.5 * normalisedSemanticScore +
          0.5 * product.suitability_score;

        return {
          ...product,
          semantic_score: semanticScore ?? null,
          combined_score: combinedScore,
        };
      })
      .sort(
        (a, b) => b.combined_score - a.combined_score
      )
      .slice(0, 6);

    return NextResponse.json({
      ...result,
      recommendations: rankedRecommendations,
    });
  } catch (error) {
    console.error("Recommendation API error:", error);

    return NextResponse.json(
      { error: "An unexpected recommendation error occurred." },
      { status: 500 }
    );
  }
}

