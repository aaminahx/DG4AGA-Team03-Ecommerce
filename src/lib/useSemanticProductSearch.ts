"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Product } from "@/lib/types";
import {
  rankProductsByKeywords,
  type RankedProduct,
} from "@/lib/productSearch";

export type SemanticSearchState = {
  status: "idle" | "loading" | "ready" | "error";
  progress?: number;
  message?: string;
};

type PendingSearch = {
  query: string;
  products: Product[];
  fallback: RankedProduct[];
  resolve: (ranked: RankedProduct[]) => void;
};

type Options = {
  enabled?: boolean;
  limit?: number;
  debounceMs?: number;
};

let sharedWorker: Worker | null = null;
let currentState: SemanticSearchState = { status: "idle" };
let nextRequestId = 0;
const stateListeners = new Set<(state: SemanticSearchState) => void>();
const pendingSearches = new Map<number, PendingSearch>();

function publishState(state: SemanticSearchState) {
  currentState = state;
  stateListeners.forEach((listener) => listener(state));
}

function initializeWorker() {
  if (sharedWorker || typeof Worker === "undefined") return;

  publishState({ status: "loading" });
  sharedWorker = new Worker(
    new URL("../app/ai-search/worker.js", import.meta.url),
    { type: "module" }
  );

  sharedWorker.onmessage = ({ data }) => {
    if (data.type === "progress") {
      publishState({ status: "loading", progress: data.progress?.progress });
      return;
    }

    if (data.type === "ready") {
      publishState({ status: "ready" });
      pendingSearches.forEach((request, requestId) => {
        sharedWorker?.postMessage({
          type: "search",
          requestId,
          query: request.query,
          products: request.products,
        });
      });
      return;
    }

    if (data.type === "result") {
      const request = pendingSearches.get(data.requestId);
      if (!request) return;
      pendingSearches.delete(data.requestId);
      request.resolve(data.ranked ?? request.fallback);
      return;
    }

    if (data.type === "error") {
      if (data.requestId !== undefined) {
        const request = pendingSearches.get(data.requestId);
        if (request) {
          pendingSearches.delete(data.requestId);
          request.resolve(request.fallback);
        }
        return;
      }

      publishState({ status: "error", message: data.message });
      pendingSearches.forEach((request) => request.resolve(request.fallback));
      pendingSearches.clear();
    }
  };

  sharedWorker.onerror = (error) => {
    publishState({ status: "error", message: error.message });
    pendingSearches.forEach((request) => request.resolve(request.fallback));
    pendingSearches.clear();
    sharedWorker?.terminate();
    sharedWorker = null;
  };
}

export function searchSemanticProducts(
  query: string,
  products: Product[]
): Promise<RankedProduct[]> {
  const cleanQuery = query.trim();
  const fallback = rankProductsByKeywords(cleanQuery, products);
  if (!cleanQuery) return Promise.resolve([]);

  initializeWorker();
  if (!sharedWorker || currentState.status === "error") {
    return Promise.resolve(fallback);
  }

  const requestId = nextRequestId++;
  return new Promise((resolve) => {
    pendingSearches.set(requestId, {
      query: cleanQuery,
      products,
      fallback,
      resolve,
    });

    if (currentState.status === "ready") {
      sharedWorker?.postMessage({
        type: "search",
        requestId,
        query: cleanQuery,
        products,
      });
    }
  });
}

export function useSemanticProductSearch(
  products: Product[],
  query: string,
  { enabled = true, limit, debounceMs = 180 }: Options = {}
) {
  const [modelState, setModelState] = useState(currentState);
  const [semanticResult, setSemanticResult] = useState<{
    query: string;
    products: Product[];
    ranked: RankedProduct[];
  } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const listener = (state: SemanticSearchState) => setModelState(state);
    stateListeners.add(listener);
    setModelState(currentState);
    initializeWorker();
    return () => {
      stateListeners.delete(listener);
    };
  }, [enabled]);

  const fallbackResults = useMemo(
    () => (query.trim() ? rankProductsByKeywords(query, products) : []),
    [products, query]
  );

  useEffect(() => {
    if (!enabled || !query.trim()) return;

    let active = true;
    const timer = window.setTimeout(() => {
      void searchSemanticProducts(query, products).then((ranked) => {
        if (active) setSemanticResult({ query, products, ranked });
      });
    }, debounceMs);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [debounceMs, enabled, products, query]);

  const search = useCallback(searchSemanticProducts, []);
  const rankedResults =
    semanticResult?.query === query && semanticResult.products === products
      ? semanticResult.ranked
      : fallbackResults;

  return {
    results: limit === undefined ? rankedResults : rankedResults.slice(0, limit),
    modelState,
    search,
  };
}