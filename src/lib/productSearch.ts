import type { Product } from "@/lib/types";

const ignoredTerms = new Set([
  "a",
  "an",
  "and",
  "anything",
  "best",
  "below",
  "cheap",
  "eco",
  "find",
  "for",
  "i",
  "less",
  "me",
  "my",
  "of",
  "over",
  "product",
  "products",
  "search",
  "show",
  "the",
  "than",
  "to",
  "under",
  "up",
  "with",
]);

export function parseProductSearch(query: string) {
  let maxPrice: number | null = null;
  const searchableQuery = query
    .toLowerCase()
    .replace(
      /\b(?:under|below|less\s+than|cheaper\s+than|up\s+to|max(?:imum)?)\s*£?\s*(\d+(?:\.\d+)?)/gi,
      (_expression, amount: string) => {
        const price = Number(amount);
        maxPrice = maxPrice === null ? price : Math.min(maxPrice, price);
        return " ";
      }
    )
    .replace(/£\s*\d+(?:\.\d+)?/g, " ");

  const terms = (searchableQuery.match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((term) => !ignoredTerms.has(term))
    .map((term) =>
      term.length > 3 && term.endsWith("s") && !term.endsWith("ss")
        ? term.slice(0, -1)
        : term
    );

  return { terms, maxPrice };
}

export function getProductSearchText(product: Product) {
  return [
    product.name,
    product.description,
    product.category?.name,
    product.brand,
    product.product_type,
    product.specifications,
    product.energy_saving,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}