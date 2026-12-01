
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  product_type?: string | null;
  specifications?: string | null;
  energy_saving?: string | null;
  semantic_score?: number | null;
  category: { name: string } | null;
};

type RecommendedProduct = Product & {
  suitability_score: number;
  combined_score: number;
};

type Category = {
  name: string;
  href: string;
  description: string;
};

const categories: Category[] = [
  {
    name: "Heating & Insulation",
    href: "/products?category=Heating",
    description:
      "Explore products that may help reduce heat loss and improve home insulation.",
  },
  {
    name: "Smart Energy",
    href: "/products?category=Smart%20Energy",
    description:
      "Discover smart devices that help you monitor and manage energy usage.",
  },
  {
    name: "Lighting",
    href: "/products?category=Lighting",
    description:
      "Explore energy-efficient lighting to help reduce electricity consumption.",
  },
  {
    name: "Water Saving",
    href: "/products?category=Water%20Saving",
    description:
      "Find products designed to help reduce household water consumption.",
  },
  {
    name: "Kitchen Appliances",
    href: "/products?category=Home%20%26%20Kitchen",
    description:
      "Discover efficient household appliances that may help reduce energy use.",
  },
];

// Categories selected according to the customer's main priority.
const priorityCategories: Record<string, string[]> = {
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
    "Smart Energy",
    "Lighting",
    "Water Saving",
    "Kitchen Appliances",
  ],
};

// Create a semantic search description from the quiz answers.
function createSearchQuery(answers: string[]) {
  const [
    property,
    people,
    ownership,
    insulation,
    windows,
    loft,
    heating,
    bill,
    smartMeter,
    priority,
    budget,
  ] = answers;

  const priorityDescriptions: Record<string, string> = {
    "Reduce heating costs":
      "Products for reducing household heating costs, preventing heat loss, improving insulation and managing heating energy.",
    "Reduce electricity usage":
      "Products for reducing household electricity consumption, monitoring electricity use and improving lighting and appliance efficiency.",
    "Improve insulation":
      "Products for insulating the home, preventing draughts and reducing heat loss through doors, windows, walls and pipes.",
    "Reduce water usage":
      "Water-saving household products that reduce water consumption and improve water efficiency.",
    "Make my home more energy efficient":
      "Products that improve overall household energy efficiency and reduce energy consumption.",
  };

  return [
    priorityDescriptions[priority] ?? priority,
    `Household type: ${property}.`,
    `Number of occupants: ${people}.`,
    `Ownership: ${ownership}.`,
    `Insulation: ${insulation}.`,
    `Windows: ${windows}.`,
    `Loft insulation: ${loft}.`,
    `Heating system: ${heating}.`,
    `Energy bill: ${bill}.`,
    `Smart meter: ${smartMeter}.`,
    `Product budget: ${budget}.`,
  ].join(" ");
}

// Reusable score display.
function ScoreDisplay({
  label,
  value,
  description,
  percentage = true,
}: {
  label: string;
  value: number | null | undefined;
  description: string;
  percentage?: boolean;
}) {
  const validScore =
    typeof value === "number" && Number.isFinite(value);

  const displayValue = validScore
    ? percentage
      ? `${(value * 100).toFixed(1)}%`
      : value.toFixed(3)
    : "Unavailable";

  const barWidth =
    validScore && percentage
      ? Math.max(0, Math.min(100, value * 100))
      : 0;

  return (
    <div style={{ marginTop: "12px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          marginBottom: "5px",
        }}
      >
        <strong style={{ fontSize: "13px" }}>
          {label}
        </strong>

        <strong
          style={{
            fontSize: "14px",
            color: "#0d8278",
          }}
        >
          {displayValue}
        </strong>
      </div>

      {percentage && (
        <div
          style={{
            height: "8px",
            background: "#e5e7eb",
            borderRadius: "10px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${barWidth}%`,
              height: "100%",
              background: "#279b78",
              borderRadius: "10px",
            }}
          />
        </div>
      )}

      <p
        style={{
          fontSize: "11px",
          color: "#64748b",
          margin: "5px 0 0",
          lineHeight: 1.4,
        }}
      >
        {description}
      </p>
    </div>
  );
}

export default function RecommendationsPage() {
  const [answers, setAnswers] = useState<string[]>([]);
  const [products, setProducts] = useState<RecommendedProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [modelError, setModelError] = useState("");
  const [searchStatus, setSearchStatus] = useState("");

  // Read the quiz answers from the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const savedAnswers = params.get("answers");

    if (savedAnswers) {
      try {
        const parsed = JSON.parse(savedAnswers);

        if (
          Array.isArray(parsed) &&
          parsed.length === 11 &&
          parsed.every((answer) => typeof answer === "string")
        ) {
          setAnswers(parsed);
        }
      } catch {
        console.error("Could not read quiz answers.");
      }
    }

    setLoaded(true);
  }, []);

  // Generate recommendations using semantic search and the neural network.
  useEffect(() => {
    if (answers.length !== 11) return;

    let cancelled = false;
    let worker: Worker | null = null;

    const controller = new AbortController();

    async function generateRecommendations() {
      setLoadingProducts(true);
      setModelError("");
      setProducts([]);
      setSearchStatus("Loading your product catalogue...");

      try {
        // Create the separate recommendation worker.
        worker = new Worker(
          new URL("./recommendation-worker.js", import.meta.url),
          { type: "module" }
        );

        const currentWorker = worker;

        // Start loading the semantic AI model.
        const readyPromise = new Promise<void>((resolve, reject) => {
          currentWorker.onmessage = ({ data }) => {
            if (data.type === "progress") {
              const progress = data.progress?.progress;

              const percentage = Number.isFinite(progress)
                ? ` ${Math.round(progress)}%`
                : "";

              if (!cancelled) {
                setSearchStatus(
                  `Loading semantic AI model${percentage}...`
                );
              }
            }

            if (data.type === "ready") {
              resolve();
            }

            if (data.type === "error") {
              reject(new Error(data.message));
            }
          };

          currentWorker.onerror = (error) => {
            reject(new Error(error.message));
          };
        });

        currentWorker.postMessage({ type: "init" });

        // Retrieve active products from Supabase through the API.
        const catalogueResponse = await fetch(
          "/api/recommendations",
          { signal: controller.signal }
        );

        if (!catalogueResponse.ok) {
          throw new Error("Could not load the EcoHome product catalogue.");
        }

        const catalogue = await catalogueResponse.json();

        const allProducts: Product[] = catalogue.products ?? [];

        if (allProducts.length === 0) {
          throw new Error("No active EcoHome products were found.");
        }

        // STEP 1: Filter products according to the main quiz priority.
        const selectedCategories =
          priorityCategories[answers[9]] ?? [];

        const availableProducts = allProducts.filter((product) =>
          selectedCategories.includes(product.category?.name ?? "")
        );

        if (availableProducts.length === 0) {
          throw new Error(
            `No active products were found in the categories selected for "${answers[9]}". Check your Supabase category names.`
          );
        }

        if (cancelled) return;

        setSearchStatus(
          `Found ${availableProducts.length} products in your priority categories. Loading AI search...`
        );

        // Wait for the semantic model to finish loading.
        await readyPromise;

        if (cancelled) return;

        // STEP 2: Use semantic search to rank relevant products.
        setSearchStatus(
          "Searching for products that match your household..."
        );

        const semanticResults = await new Promise<Product[]>(
          (resolve, reject) => {
            currentWorker.onmessage = ({ data }) => {
              if (data.type === "progress") return;

              if (data.type === "result") {
                resolve(data.ranked ?? []);
              }

              if (data.type === "error") {
                reject(new Error(data.message));
              }
            };

            currentWorker.onerror = (error) => {
              reject(new Error(error.message));
            };

            currentWorker.postMessage({
              type: "search",
              query: createSearchQuery(answers),
              products: availableProducts,
            });
          }
        );

        if (cancelled) return;

        if (semanticResults.length === 0) {
          throw new Error(
            "Semantic search could not find suitable products."
          );
        }

        setSearchStatus(
          `Found ${semanticResults.length} relevant products. Ranking household suitability...`
        );

        // STEP 3: Send candidate IDs and semantic scores to the API.
        const candidateIds = semanticResults.map((product) =>
          String(product.id)
        );

        const semanticScores = semanticResults.map((product) => ({
          id: String(product.id),
          semantic_score: product.semantic_score,
        }));

        const recommendationResponse = await fetch(
          "/api/recommendations",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              answers,
              candidateIds,
              semanticScores,
            }),
            signal: controller.signal,
          }
        );

        if (!recommendationResponse.ok) {
          const errorResult = await recommendationResponse.json();

          throw new Error(
            errorResult.error ??
              "The neural network could not rank the products."
          );
        }

        const result = await recommendationResponse.json();

        if (!cancelled) {
          setProducts(result.recommendations ?? []);

          setSearchStatus(
            `Successfully ranked ${result.recommendations?.length ?? 0} products for your household.`
          );
        }
      } catch (error) {
        if (
          cancelled ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }

        console.error("Recommendation error:", error);

        setModelError(
          error instanceof Error
            ? error.message
            : "Could not generate recommendations."
        );
      } finally {
        if (!cancelled) {
          setLoadingProducts(false);
        }
      }
    }

    generateRecommendations();

    return () => {
      cancelled = true;
      controller.abort();
      worker?.terminate();
    };
  }, [answers]);

  // Loading state.
  if (!loaded) {
    return (
      <main className="section">
        Loading your recommendations...
      </main>
    );
  }

  // Invalid or missing quiz answers.
  if (answers.length !== 11) {
    return (
      <main className="section">
        <h1>We couldn't find your quiz answers</h1>

        <p>
          Please complete the quiz again to receive recommendations.
        </p>

        <Link href="/quiz">Take the quiz again</Link>
      </main>
    );
  }

  // Extract relevant answers.
  const priority = answers[9];
  const insulation = answers[3];
  const windows = answers[4];
  const loft = answers[5];
  const smartMeter = answers[8];
  const budget = answers[10];
  const bill = answers[7];

  // Preserve the original additional category recommendations.
  const recommendedNames = new Set<string>();

  (priorityCategories[priority] ?? []).forEach((name) =>
    recommendedNames.add(name)
  );

  if (
    insulation === "Poorly insulated" ||
    windows === "Single glazed" ||
    loft === "No"
  ) {
    recommendedNames.add("Heating & Insulation");
  }

  if (smartMeter === "No" || smartMeter === "Not sure") {
    recommendedNames.add("Smart Energy");
  }

  if (bill === "£151–£200" || bill === "Over £200") {
    recommendedNames.add("Smart Energy");
  }

  const categoryRecommendations = categories.filter((category) =>
    recommendedNames.has(category.name)
  );

  return (
    <main className="section">
      <div
        style={{
          width: "100%",
          maxWidth: "1800px",
          margin: "30px auto",
          padding: "0 10px",
          boxSizing: "border-box",
        }}
      >
        <span className="eco-eyebrow">
          Your personalised energy plan
        </span>

        <h1>Your Energy-Saving Recommendations</h1>

        <p>
          Based on your answers, here are products and categories
          worth exploring to help make your home more energy efficient.
        </p>

        {/* EcoHome navy and yellow priority box */}
        <div
          style={{
            background: "#102747",
            color: "#ffffff",
            padding: "24px",
            borderRadius: "12px",
            margin: "25px 0",
            borderLeft: "6px solid #ffbf00",
          }}
        >
          <h2
            style={{
              color: "#ffbf00",
              marginTop: 0,
            }}
          >
            Your main priority
          </h2>

          <p
            style={{
              fontSize: "22px",
              fontWeight: "700",
            }}
          >
            {priority}
          </p>

          <p
            style={{
              color: "#ffffff",
              marginBottom: 0,
            }}
          >
            Your selected product budget:{" "}
            <strong style={{ color: "#ffbf00" }}>
              {budget}
            </strong>
          </p>
        </div>

        <section style={{ marginTop: "35px" }}>
          <h2>Products recommended for your home</h2>

          <p>
            Semantic AI search identifies relevant products within
            your priority categories. Our neural network then assesses
            their suitability for your household. Both scores contribute
            to the final combined recommendation ranking.
          </p>

          <p style={{ fontSize: "13px", color: "#64748b" }}>
            These scores are experimental ranking signals generated
            using a semantic search model and synthetic training data.
            They are not verified probabilities of energy savings
            or financial savings.
          </p>

          {loadingProducts && (
            <p aria-live="polite">{searchStatus}</p>
          )}

          {modelError && (
            <p role="alert">{modelError}</p>
          )}

          {!loadingProducts &&
            !modelError &&
            products.length === 0 && (
              <p>
                No individual product recommendations were returned.
              </p>
            )}

          {/* Three product cards per row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "18px",
              marginTop: "22px",
              width: "100%",
            }}
          >
            {products.map((product) => (
              <article
                key={product.id}
                style={{
                  border: "1px solid #d1d5db",
                  borderRadius: "12px",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  background: "white",
                }}
              >
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    style={{
                      width: "100%",
                      height: "200px",
                      objectFit: "contain",
                      padding: "12px",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: "200px",
                      display: "grid",
                      placeItems: "center",
                      background: "#f1f5f9",
                    }}
                  >
                    Product image unavailable
                  </div>
                )}

                <div
                  style={{
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    gap: "10px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      color: "#64748b",
                    }}
                  >
                    {product.category?.name ?? "EcoHome product"}
                  </span>

                  <h3 style={{ margin: 0 }}>
                    {product.name}
                  </h3>

                  <p style={{ fontSize: "14px", lineHeight: 1.5 }}>
                    {product.description}
                  </p>

                  <strong style={{ fontSize: "19px" }}>
                    £{Number(product.price).toFixed(2)}
                  </strong>

                  <div
                    style={{
                      borderTop: "1px solid #e5e7eb",
                      paddingTop: "12px",
                      marginTop: "8px",
                    }}
                  >
                    <h4
                      style={{
                        margin: "0 0 12px",
                        fontSize: "15px",
                        color: "#102747",
                      }}
                    >
                      AI recommendation scores
                    </h4>

                    <ScoreDisplay
                      label="Semantic similarity"
                      value={product.semantic_score}
                      percentage={false}
                      description="Raw similarity between the quiz search and product description. Higher is more similar."
                    />

                    <ScoreDisplay
                      label="Household suitability"
                      value={product.suitability_score}
                      description="Neural network suitability ranking signal."
                    />

                    {/* Yellow combined recommendation score box */}
                    <div
                      style={{
                        marginTop: "16px",
                        padding: "12px",
                        background: "#e5f4f1",
                        borderRadius: "8px",
                        border: "1px solid #b7e4d7",
                      }}
                    >
                      <ScoreDisplay
                        label="Combined recommendation score"
                        value={product.combined_score}
                        description="50% normalised semantic relevance and 50% household suitability."
                      />
                    </div>
                  </div>

                  <Link
                    href={`/products/${product.id}`}
                    className="yellow-button"
                    style={{
                      marginTop: "auto",
                      textAlign: "center",
                    }}
                  >
                    View product →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section style={{ marginTop: "45px" }}>
          <h2>Recommended product categories</h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 350px), 1fr))",
              gap: "20px",
              marginTop: "20px",
            }}
          >
            {categoryRecommendations.map((category) => (
              <div
                key={category.name}
                style={{
                  border: "1px solid #d1d5db",
                  borderRadius: "12px",
                  padding: "22px",
                }}
              >
                <h3>{category.name}</h3>

                <p>{category.description}</p>

                <Link
                  className="yellow-button"
                  href={category.href}
                >
                  Explore products →
                </Link>
              </div>
            ))}
          </div>

          {categoryRecommendations.length === 0 && (
            <p>
              We couldn't identify a category from your answers.
              Please try the quiz again.
            </p>
          )}
        </section>

        <div style={{ marginTop: "35px" }}>
          <Link href="/quiz">Retake the quiz</Link>
          {" | "}
          <Link href="/products">Browse all products</Link>
        </div>
      </div>
    </main>
  );
}

