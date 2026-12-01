
"use client";

import { useState } from "react";
import { useCart } from "./CartProvider";
import { ShoppingBasket } from "lucide-react";

type Props = {
  product: {
    id: string;
    name: string;
    price: number;
    stock_quantity: number;
    image_url?: string | null;
  };
};

export default function AddToCartButton({ product }: Props) {
  const { items, addToCart, clearCartMessage } = useCart();
  const [localMessage, setLocalMessage] = useState<string | null>(null);

  const handleAddToCart = () => {
    setLocalMessage(null);
    clearCartMessage();

    const existingItem = items.find(
      (item) => item.id === product.id
    );

    const currentQuantity = existingItem?.quantity ?? 0;

    if (product.stock_quantity <= 0) {
      setLocalMessage("This product is currently out of stock.");
      return;
    }

    if (currentQuantity + 1 > product.stock_quantity) {
      setLocalMessage(
        `Only ${product.stock_quantity} units of ${product.name} are available.`
      );
      return;
    }

    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      stock_quantity: product.stock_quantity,
      image_url: product.image_url ?? null,
    });
  };

  return (
    <div style={{ width: "100%" }}>
      <button
        type="button"
        onClick={handleAddToCart}
        disabled={product.stock_quantity <= 0}
        style={{
          backgroundColor:
            product.stock_quantity <= 0 ? "#cccccc" : "#F4C542",
          color: "#17233B",
          border: "none",
          borderRadius: "12px",
          padding: "12px 20px",
          marginTop: "12px",
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
          fontSize: "16px",
          fontWeight: 600,
          cursor:
            product.stock_quantity <= 0 ? "not-allowed" : "pointer",
          transition: "all 0.2s ease",
        }}
      >
        <ShoppingBasket size={19} />
        {product.stock_quantity <= 0 ? "Out of Stock" : "Add to Basket"}
      </button>

      {localMessage && (
        <p
          role="alert"
          style={{
            color: "#c62828",
            fontSize: "14px",
            marginTop: "8px",
            textAlign: "center",
          }}
        >
          {localMessage}
        </p>
      )}
    </div>
  );
}

