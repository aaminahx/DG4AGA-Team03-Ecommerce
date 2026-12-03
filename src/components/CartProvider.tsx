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
};

type CartContextType = {
  items: CartItem[];
  addToCart: (product: Omit<CartItem, "quantity">) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextType | undefined>(
  undefined
);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [notification, setNotification] = useState<{
    name: string;
    timestamp: number;
  } | null>(null);

  // Load the saved basket when the website opens
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("basket");

      if (savedCart) {
        setItems(JSON.parse(savedCart));
      }
    } catch (error) {
      console.error("Could not load basket:", error);
    } finally {
      setLoaded(true);
    }
  }, []);

  // Save basket changes
  useEffect(() => {
    if (loaded) {
      localStorage.setItem("basket", JSON.stringify(items));
    }
  }, [items, loaded]);

  // Automatically dismiss basket notifications
  useEffect(() => {
    if (!notification) return;

    const timer = window.setTimeout(() => {
      setNotification(null);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [notification]);

  // Add a product to the basket
  const addToCart = (product: Omit<CartItem, "quantity">) => {
    setItems((currentItems) => {
      const existingItem = currentItems.find(
        (item) => item.id === product.id
      );

      if (existingItem) {
        return currentItems.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...currentItems, { ...product, quantity: 1 }];
    });

    // Display basket confirmation
    setNotification({
      name: product.name,
      timestamp: Date.now(),
    });
  };

  // Remove a product
  const removeFromCart = (id: string) => {
    setItems((currentItems) =>
      currentItems.filter((item) => item.id !== id)
    );
  };

  // Update product quantity
  const updateQuantity = (id: string, quantity: number) => {
    if (quantity < 1) return;

    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === id ? { ...item, quantity } : item
      )
    );
  };

  // Empty the basket
  const clearCart = () => {
    setItems([]);
    setNotification(null);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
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