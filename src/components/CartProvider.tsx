
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

import Link from "next/link";
import { CheckCircle2, X } from "lucide-react";

type CartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stock_quantity: number | null;
  image_url?: string | null;
};

type CartContextType = {
  items: CartItem[];
  cartMessage: string | null;
  addToCart: (product: Omit<CartItem, "quantity">) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  clearCartMessage: () => void;
};

const CartContext = createContext<CartContextType | undefined>(
  undefined
);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [cartMessage, setCartMessage] = useState<string | null>(null);

  const [notification, setNotification] = useState<{
    name: string;
    timestamp: number;
  } | null>(null);

  // Load the saved basket and refresh stock and product images.
  useEffect(() => {
    let cancelled = false;

    const loadBasket = async () => {
      try {
        const savedCart = localStorage.getItem("basket");

        let validItems: CartItem[] = [];

        if (savedCart) {
          const parsedCart = JSON.parse(savedCart);

          if (Array.isArray(parsedCart)) {
            validItems = parsedCart
              .filter(
                (item) =>
                  item &&
                  typeof item.id === "string" &&
                  typeof item.name === "string" &&
                  typeof item.price === "number" &&
                  Number.isInteger(item.quantity) &&
                  item.quantity > 0
              )
              .map((item) => ({
                id: item.id,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                stock_quantity:
                  typeof item.stock_quantity === "number" &&
                  Number.isFinite(item.stock_quantity)
                    ? item.stock_quantity
                    : null,
                image_url:
                  typeof item.image_url === "string"
                    ? item.image_url
                    : null,
              }));
          }
        }

        if (validItems.length > 0) {
          try {
            const response = await fetch("/api/cart/stock", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                productIds: validItems.map((item) => item.id),
              }),
            });

            if (!response.ok) {
              throw new Error("Could not refresh basket stock.");
            }

            const result = await response.json();

            if (!Array.isArray(result.products)) {
              throw new Error("Invalid stock response.");
            }

            const stockById = new Map<
              string,
              {
                stock_quantity: number;
                is_active: boolean;
                image_url: string | null;
              }
            >();

            for (const product of result.products) {
              if (
                product &&
                typeof product.id === "string" &&
                Number.isInteger(product.stock_quantity) &&
                product.stock_quantity >= 0 &&
                typeof product.is_active === "boolean"
              ) {
                stockById.set(product.id, {
                  stock_quantity: product.stock_quantity,
                  is_active: product.is_active,
                  image_url:
                    typeof product.image_url === "string"
                      ? product.image_url
                      : null,
                });
              }
            }

            validItems = validItems.map((item) => {
              const latestProduct = stockById.get(item.id);

              return {
                ...item,
                stock_quantity:
                  latestProduct && latestProduct.is_active
                    ? latestProduct.stock_quantity
                    : 0,
                image_url:
                  latestProduct?.image_url ?? item.image_url ?? null,
              };
            });
          } catch (error) {
            console.error("Could not refresh basket stock:", error);

            // Do not allow checkout with unverified stock.
            validItems = validItems.map((item) => ({
              ...item,
              stock_quantity: null,
            }));
          }
        }

        if (cancelled) return;

        setItems(validItems);
      } catch (error) {
        console.error("Could not load basket:", error);

        if (!cancelled) {
          setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoaded(true);
        }
      }
    };

    loadBasket();

    return () => {
      cancelled = true;
    };
  }, []);

  // Save basket changes.
  useEffect(() => {
    if (loaded) {
      localStorage.setItem("basket", JSON.stringify(items));
    }
  }, [items, loaded]);

  // Automatically dismiss basket notifications.
  useEffect(() => {
    if (!notification) return;

    const timer = window.setTimeout(() => {
      setNotification(null);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [notification]);

  // Add a product to the basket.
  const addToCart = (product: Omit<CartItem, "quantity">) => {
    setCartMessage(null);

    if (
      !Number.isInteger(product.stock_quantity) ||
      product.stock_quantity === null ||
      product.stock_quantity <= 0
    ) {
      setCartMessage("This product is currently out of stock.");
      return;
    }

    const existingItem = items.find(
      (item) => item.id === product.id
    );

    const currentQuantity = existingItem?.quantity ?? 0;

    if (currentQuantity + 1 > product.stock_quantity) {
      setCartMessage(
        `Only ${product.stock_quantity} units of ${product.name} are available.`
      );
      return;
    }

    if (existingItem) {
      setItems((currentItems) =>
        currentItems.map((item) =>
          item.id === product.id
            ? {
                ...item,
                stock_quantity: product.stock_quantity,
                image_url: product.image_url ?? item.image_url ?? null,
                quantity: item.quantity + 1,
              }
            : item
        )
      );
    } else {
      setItems((currentItems) => [
        ...currentItems,
        { ...product, quantity: 1 },
      ]);
    }

    // Display basket confirmation.
    setNotification({
      name: product.name,
      timestamp: Date.now(),
    });
  };

  // Remove a product.
  const removeFromCart = (id: string) => {
    setCartMessage(null);

    setItems((currentItems) =>
      currentItems.filter((item) => item.id !== id)
    );
  };

  // Update product quantity.
  const updateQuantity = (id: string, quantity: number) => {
    setCartMessage(null);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return;
    }

    const item = items.find((item) => item.id === id);

    if (!item) return;

    if (
      item.stock_quantity !== null &&
      quantity > item.stock_quantity
    ) {
      setCartMessage(
        `Only ${item.stock_quantity} units of ${item.name} are available.`
      );
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === id ? { ...item, quantity } : item
      )
    );
  };

  // Empty the basket.
  const clearCart = () => {
    setItems([]);
    setNotification(null);
    setCartMessage(null);
  };

  // Clear basket warning.
  const clearCartMessage = () => {
    setCartMessage(null);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        cartMessage,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        clearCartMessage,
      }}
    >
      {children}

      {/* Basket confirmation notification */}
      <div className="eco-basket-notification-region">
        <div role="status" aria-live="polite" aria-atomic="true">
          {notification && (
            <div className="eco-basket-toast">
              <div className="eco-basket-toast-heading">
                <CheckCircle2 size={24} aria-hidden="true" />

                <strong>Added to your basket!</strong>

                <button
                  type="button"
                  className="eco-basket-toast-close"
                  aria-label="Dismiss basket notification"
                  onClick={() => setNotification(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <p>{notification.name}</p>

              <div className="eco-basket-toast-actions">
                <Link
                  href="/cart"
                  className="eco-basket-toast-view"
                  onClick={() => setNotification(null)}
                >
                  View basket
                </Link>

                <button
                  type="button"
                  className="eco-basket-toast-continue"
                  onClick={() => setNotification(null)}
                >
                  Continue shopping
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
