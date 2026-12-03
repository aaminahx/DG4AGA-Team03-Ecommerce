import type { Product } from "@/lib/types";

export type RankedProduct = Product & { score: number };

const ignoredTerms = new Set([
  "a", "an", "and", "anything", "best", "below", "cheap", "eco", "find",
  "for", "i", "less", "me", "my", "of", "or", "over", "product",
  "products", "search", "show", "the", "than", "to", "under", "up", "with",
]);

const synonyms: Record<string, string[]> = {
  bill: ["cost", "electricity", "energy", "power", "saving"],
  charge: ["charging", "charger", "power", "socket"],
  cut: ["efficient", "lower", "reduce", "save", "saving"],
  heating: ["heat", "heater", "radiator", "warm"],
  warm: ["heat", "heater", "heating", "radiator"],
};

function normalizeTerm(term: string) {
  if (term.length > 4 && term.endsWith("ies")) return `${term.slice(0, -3)}y`;
  if (term.length > 3 && term.endsWith("s") && !term.endsWith("ss")) {
    return term.slice(0, -1);
  }
  return term;
}

function getPriceLimit(query: string) {
  let maxPrice: number | null = null;
  const withoutLeadingBudget = query.replace(
    /\b(?:under|below|less\s+than|cheaper\s+than|up\s+to|max(?:imum)?)\s*£?\s*(\d+(?:\.\d+)?)/gi,
    (_expression, amount: string) => {
      const price = Number(amount);
      maxPrice = maxPrice === null ? price : Math.min(maxPrice, price);
      return " ";
    }
  );
  const withoutTrailingBudget = withoutLeadingBudget.replace(
    /£\s*(\d+(?:\.\d+)?)\s*(?:or\s+less|and\s+under|max(?:imum)?)/gi,
    (_expression, amount: string) => {
      const price = Number(amount);
      maxPrice = maxPrice === null ? price : Math.min(maxPrice, price);
      return " ";
    }
  );

  return { maxPrice, withoutPrice: withoutTrailingBudget.replace(/£\s*\d+(?:\.\d+)?/g, " ") };
}

export function parseProductSearch(query: string) {
  const { maxPrice, withoutPrice } = getPriceLimit(String(query ?? "").toLowerCase());
  const semanticQuery = withoutPrice.trim();
  const searchableQuery = semanticQuery.toLowerCase();

  const terms = (searchableQuery.match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((term) => !ignoredTerms.has(term))
    .map(normalizeTerm);

  return { terms, maxPrice, semanticQuery };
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
    product.colour,
    product.size_capacity,
    product.warranty,
    product.drawbacks,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function rankProductsByKeywords(
  query: string,
  products: Product[]
): RankedProduct[] {
  const { terms, maxPrice } = parseProductSearch(query);

  return products
    .map((product) => {
      const searchableText = getProductSearchText(product);
      const normalizedText = (searchableText.match(/[\p{L}\p{N}]+/gu) ?? [])
        .map(normalizeTerm)
        .join(" ");
      const matchedTerms = terms.reduce((score, term) => {
        const alternatives = [term, ...(synonyms[term] ?? [])].map(normalizeTerm);
        return score + Number(alternatives.some((alternative) =>
          normalizedText.includes(alternative)
        ));
      }, 0);

      return { ...product, score: terms.length ? matchedTerms / terms.length : 0 };
    })
    .filter(({ price, score }) => {
      const withinBudget = maxPrice === null || Number(price) <= maxPrice;
      return withinBudget && (terms.length === 0 || score > 0);
    })
    .sort((a, b) => b.score - a.score || Number(a.price) - Number(b.price));
}