
"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";

export default function CartPage() {
  const {
    items,
    cartMessage,
    removeFromCart,
    updateQuantity,
    clearCart,
  } = useCart();

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const hasInvalidStock = items.some(
    (item) =>
      item.stock_quantity === null ||
      item.quantity > item.stock_quantity
  );

  const qualifiesForFreeDelivery =
    subtotal >= 50 && !hasInvalidStock;

  const deliveryCost = qualifiesForFreeDelivery ? 0 : 4.99;
  const total = subtotal + deliveryCost;

  const amountForFreeDelivery = Math.max(0, 50 - subtotal);

  const deliveryProgress = hasInvalidStock
    ? 0
    : Math.min((subtotal / 50) * 100, 100);

  const formatPrice = (price: number) =>
    `£${price.toFixed(2)}`;

  if (items.length === 0) {
    return (
      <main className="cart-page">
        <div className="cart-heading">
          <span className="eyebrow">
            EcoHome / Your Shopping Basket
          </span>

          <h1>Your Basket</h1>

          <p>Sustainable choices for a happier home.</p>
        </div>

        <div className="cart-empty">
          <h2>Your basket is empty</h2>

          <p>
            Discover our sustainable products and find
            something lovely for your home.
          </p>

          <Link href="/products">
            Explore Products
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <div className="cart-heading">
        <span className="eyebrow">
          EcoHome / Your Shopping Basket
        </span>

        <h1>Your Basket</h1>

        <p>Sustainable choices for a happier home.</p>
      </div>

      <div className="cart-layout">
        {/* Basket products */}
        <section className="cart-items">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "18px",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <h2 style={{ margin: 0 }}>
              Your Items ({items.length})
            </h2>

            <Link
              href="/products"
              style={{
                color: "#27834a",
                fontWeight: 600,
                fontSize: "14px",
                textDecoration: "none",
              }}
            >
              Continue shopping →
            </Link>
          </div>

          {cartMessage && (
            <p
              role="alert"
              style={{
                color: "#c62828",
                backgroundColor: "#fff0f0",
                padding: "12px",
                borderRadius: "8px",
                marginBottom: "16px",
              }}
            >
              {cartMessage}
            </p>
          )}

          {items.map((item) => {
            const stockUnknown = item.stock_quantity === null;

            const exceedsStock =
              !stockUnknown &&
              item.quantity > item.stock_quantity!;

            return (
              <article
                className="cart-item"
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "20px",
                  padding: "20px",
                  marginBottom: "16px",
                  backgroundColor: "#ffffff",
                  border: "1px solid #e7e9e5",
                  borderRadius: "14px",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                  flexWrap: "wrap",
                }}
              >
                {/* Product image */}
                <div
                  style={{
                    width: "112px",
                    height: "112px",
                    minWidth: "112px",
                    backgroundColor: "#f7f8f5",
                    borderRadius: "12px",
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      loading="lazy"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        padding: "8px",
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        fontSize: "36px",
                        fontWeight: 700,
                        color: "#27834a",
                      }}
                      aria-hidden="true"
                    >
                      {item.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>

                {/* Product details */}
                <div
                  style={{
                    flex: "1 1 180px",
                    minWidth: 0,
                  }}
                >
                  <h2
                    style={{
                      fontSize: "17px",
                      fontWeight: 700,
                      color: "#17233B",
                      margin: "0 0 8px",
                      lineHeight: 1.4,
                    }}
                  >
                    {item.name}
                  </h2>

                  <p
                    style={{
                      fontSize: "14px",
                      color: "#777",
                      margin: "0 0 5px",
                    }}
                  >
                    Unit price: {formatPrice(item.price)}
                  </p>

                  <p
                    style={{
                      fontSize: "15px",
                      fontWeight: 700,
                      color: "#17233B",
                      margin: "8px 0",
                    }}
                  >
                    Item subtotal:{" "}
                    {formatPrice(item.price * item.quantity)}
                  </p>

                  {stockUnknown ? (
                    <p
                      style={{
                        color: "#c62828",
                        fontSize: "13px",
                        margin: "8px 0 0",
                      }}
                    >
                      Stock availability needs to be checked.
                    </p>
                  ) : (
                    <p
                      style={{
                        color: exceedsStock ? "#c62828" : "#27834a",
                        fontSize: "13px",
                        fontWeight: 600,
                        margin: "8px 0 0",
                      }}
                    >
                      {exceedsStock
                        ? `Only ${item.stock_quantity} units available. Please reduce your quantity.`
                        : item.stock_quantity === 0
                          ? "Currently out of stock."
                          : `${item.stock_quantity} units available in stock.`}
                    </p>
                  )}
                </div>

                {/* Quantity and remove controls */}
                <div
                  className="cart-item-controls"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "12px",
                    marginLeft: "auto",
                  }}
                >
                  <div
                    className="cart-quantity"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      border: "1px solid #e0e4dc",
                      borderRadius: "9px",
                      padding: "5px 10px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.id, item.quantity - 1)
                      }
                      disabled={item.quantity <= 1}
                      aria-label={`Decrease quantity of ${item.name}`}
                      style={{
                        border: "none",
                        background: "transparent",
                        fontSize: "20px",
                        cursor: item.quantity <= 1
                          ? "not-allowed"
                          : "pointer",
                        color: "#17233B",
                        opacity: item.quantity <= 1 ? 0.4 : 1,
                      }}
                    >
                      −
                    </button>

                    <span
                      style={{
                        fontWeight: 700,
                        minWidth: "20px",
                        textAlign: "center",
                      }}
                    >
                      {item.quantity}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.id, item.quantity + 1)
                      }
                      disabled={
                        stockUnknown ||
                        item.quantity >= item.stock_quantity!
                      }
                      aria-label={`Increase quantity of ${item.name}`}
                      style={{
                        border: "none",
                        background: "transparent",
                        fontSize: "20px",
                        cursor: "pointer",
                        color: "#17233B",
                        opacity:
                          stockUnknown ||
                          item.quantity >= item.stock_quantity!
                            ? 0.4
                            : 1,
                      }}
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="cart-remove"
                    onClick={() => removeFromCart(item.id)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#c62828",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Remove item
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        {/* Order summary */}
        <aside className="cart-summary">
          <h2>Order Summary</h2>

          {hasInvalidStock && (
            <div
              role="alert"
              style={{
                backgroundColor: "#fff0f0",
                color: "#c62828",
                padding: "12px",
                borderRadius: "8px",
                marginBottom: "16px",
              }}
            >
              <strong>Stock check required</strong>

              <p style={{ marginTop: "6px" }}>
                Some products have unknown or insufficient stock.
                Please review your basket before checking out.
              </p>
            </div>
          )}

          {/* Free delivery progress */}
          <div>
            {hasInvalidStock ? (
              <p className="delivery-message">
                Free delivery will be calculated once stock is verified.
              </p>
            ) : subtotal < 50 ? (
              <p className="delivery-message">
                You&apos;re {formatPrice(amountForFreeDelivery)} away
                from free delivery!
              </p>
            ) : (
              <p className="delivery-message">
                You&apos;ve unlocked free delivery!
              </p>
            )}

            <div className="delivery-track">
              <div
                className="delivery-progress"
                style={{ width: `${deliveryProgress}%` }}
              />
            </div>

            <p className="delivery-caption">
              Free standard delivery on valid orders of £50 or more.
            </p>
          </div>

          {/* Price breakdown */}
          <div className="cart-price-row">
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>

          <div className="cart-price-row">
            <span>Delivery</span>
            <span>
              {deliveryCost === 0
                ? "Free"
                : formatPrice(deliveryCost)}
            </span>
          </div>

          <div className="cart-total">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>

          {/* Checkout */}
          {hasInvalidStock ? (
            <button
              type="button"
              className="cart-checkout"
              disabled
              style={{
                opacity: 0.5,
                cursor: "not-allowed",
                width: "100%",
              }}
            >
              Check Stock Before Checkout
            </button>
          ) : (
            <Link
              href="/checkout"
              className="cart-checkout"
            >
              Proceed to Checkout
            </Link>
          )}

          {/* Additional actions */}
          <div className="cart-actions">
            <Link href="/products">
              Continue Shopping
            </Link>

            <button
              type="button"
              onClick={clearCart}
            >
              Empty Basket
            </button>
          </div>
        </aside>
      </div>

      <p style={{ marginTop: "32px", textAlign: "center" }}>
        Need to return an item?{" "}
        <Link
          href="/returns"
          style={{
            fontWeight: 700,
            textDecoration: "underline",
          }}
        >
          View our Returns &amp; Refunds page
        </Link>
      </p>
    </main>
  );
}







