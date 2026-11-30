
import { pipeline } from "@huggingface/transformers";

let extractorPromise;

function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2",
      {
        dtype: "q8",
        progress_callback: (progress) => {
          self.postMessage({ type: "progress", progress });
        },
      }
    );
  }

  return extractorPromise;
}

function dot(a, b) {
  let total = 0;

  for (let i = 0; i < a.length; i += 1) {
    total += a[i] * b[i];
  }

  return total;
}

async function initialiseModel() {
  try {
    await getExtractor();
    self.postMessage({ type: "ready" });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error?.message || String(error),
    });
  }
}

self.onmessage = async (event) => {
  const { type, query, products } = event.data ?? {};

  if (type === "init") {
    await initialiseModel();
    return;
  }

  if (type !== "search") return;

  try {
    const cleanQuery = String(query ?? "").trim();

    if (!cleanQuery) {
      self.postMessage({
        type: "result",
        ranked: [],
      });
      return;
    }

    const availableProducts = Array.isArray(products)
      ? products
      : [];

    if (availableProducts.length === 0) {
      self.postMessage({
        type: "result",
        ranked: [],
      });
      return;
    }

    const extractor = await getExtractor();

    const texts = [
      cleanQuery,
      ...availableProducts.map((product) =>
        [
          product.name ?? "",
          product.description ?? "",
          product.product_type ?? "",
          product.specifications ?? "",
          product.energy_saving ?? "",
          product.category?.name ?? "",
        ].join(". ")
      ),
    ];

    const tensor = await extractor(texts, {
      pooling: "mean",
      normalize: true,
    });

    const vectors = tensor.tolist();

    const ranked = availableProducts
      .map((product, index) => ({
        ...product,
        semantic_score: dot(
          vectors[0],
          vectors[index + 1]
        ),
      }))
      .sort(
        (a, b) => b.semantic_score - a.semantic_score
      )
      .slice(0, 20);

    self.postMessage({
      type: "result",
      ranked,
    });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error?.message || String(error),
    });
  }
};

