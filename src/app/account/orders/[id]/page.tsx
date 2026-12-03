import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  Check,
  Package,
  Truck,
  ShoppingBag,
  MapPin,
  CreditCard,
  CircleHelp,
  RotateCcw,
  MessageCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";

const ORDER_STEPS = [
  "placed",
  "processing",
  "dispatched",
  "delivered",
];

const STATUS_LABELS: Record<string, string> = {
  placed: "Placed",
  processing: "Processing",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_MESSAGES: Record<string, string> = {
  placed: "We've received your order.",
  processing: "We're preparing your order for dispatch.",
  dispatched: "Your order is on its way.",
  delivered: "Your order has been delivered.",
  cancelled: "Your order has been cancelled.",
};

const currency = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export default async function CustomerOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();

  if (!supabase) {
    throw new Error("Order service unavailable.");
  }

  // Verify the signed-in customer.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login?next=/account");
  }

  // Verify account status.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("is_suspended")
      .eq("id", user.id)
      .single();

  if (profileError || !profile) {
    redirect("/login?reason=verification-failed");
  }

  if (profile.is_suspended !== false) {
    redirect("/login?reason=account-suspended");
  }

  // Validate the order reference.
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(id)) {
    notFound();
  }

  // Only retrieve orders belonging to this customer.
  const { data: order, error } = await supabase
    .from("orders")
    .select(`
      id,
      first_name,
      last_name,
      email,
      phone,
      address,
      city,
      postcode,
      subtotal,
      delivery_cost,
      total,
      status,
      payment_status,
      created_at,
      order_items (
        id,
        product_name,
        quantity,
        unit_price,
        line_total
      )
    `)
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Unable to load your order.");
  }

  if (!order) {
    notFound();
  }

  const currentStep = ORDER_STEPS.indexOf(order.status);

  const cancelled = order.status === "cancelled";
  const delivered = order.status === "delivered";

  const orderDate = new Date(
    order.created_at
  ).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });

  const stepIcons = [
    ShoppingBag,
    Package,
    Truck,
    Check,
  ];

  return (
    <main className="section eco-order-page">

      {/* BACK NAVIGATION */}

      <Link
        href="/account"
        className="eco-order-back"
      >
        ← Back to My Account
      </Link>

      <span className="eyebrow">
        EcoHome / My Account / Order Details
      </span>

      {/* ORDER HEADING */}

      <div className="eco-order-heading">
        <div>
          <h1>
            Order #{order.id.slice(0, 8).toUpperCase()}
          </h1>

          <p>Placed on {orderDate}</p>
        </div>

        <span
          className={`eco-order-badge eco-order-${order.status}`}
        >
          {STATUS_LABELS[order.status] ?? order.status}
        </span>
      </div>

      {/* ORDER TRACKING */}

      <section className="eco-order-card">
        <h2>Track your order</h2>

        <p>
          {STATUS_MESSAGES[order.status] ??
            "Check your current order status."}
        </p>

        {cancelled ? (
          <div className="eco-order-cancelled">
            This order has been cancelled.
          </div>
        ) : (
          <ol
            className="eco-order-tracker"
            aria-label="Order progress"
          >
            {ORDER_STEPS.map((step, index) => {
              const Icon = stepIcons[index];

              const completed = index < currentStep;
              const active = index === currentStep;

              return (
                <li
                  key={step}
                  aria-current={active ? "step" : undefined}
                  className={[
                    "eco-order-step",
                    completed ? "is-complete" : "",
                    active ? "is-current" : "",
                  ].join(" ")}
                >
                  <div className="eco-order-step-icon">
                    {completed ? (
                      <Check size={22} aria-hidden="true" />
                    ) : (
                      <Icon size={22} aria-hidden="true" />
                    )}
                  </div>

                  <strong>{STATUS_LABELS[step]}</strong>

                  <small>
                    {completed
                      ? "Completed"
                      : active
                        ? "Current status"
                        : "Pending"}
                  </small>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* PURCHASED PRODUCTS */}

      <section className="eco-order-card">
        <h2>Items ordered</h2>

        {order.order_items.map((item) => (
          <div
            className="eco-order-item"
            key={item.id}
          >
            <div className="eco-order-product-icon">
              <Package size={28} aria-hidden="true" />
            </div>

            <div className="eco-order-item-info">
              <strong>{item.product_name}</strong>

              <p>Quantity: {item.quantity}</p>

              <p>
                {currency.format(Number(item.unit_price))}
                {" each"}
              </p>
            </div>

            <strong>
              {currency.format(
                Number(
                  item.line_total ??
                    item.quantity * Number(item.unit_price)
                )
              )}
            </strong>
          </div>
        ))}

        {/* ORDER TOTALS */}

        <div className="eco-order-totals">
          <div>
            <span>Subtotal</span>

            <span>
              {currency.format(Number(order.subtotal))}
            </span>
          </div>

          <div>
            <span>Delivery</span>

            <span>
              {Number(order.delivery_cost) === 0
                ? "Free"
                : currency.format(
                    Number(order.delivery_cost)
                  )}
            </span>
          </div>

          <div className="eco-order-grand-total">
            <strong>Order total</strong>

            <strong>
              {currency.format(
                Number(
                  order.total ??
                    Number(order.subtotal) +
                    Number(order.delivery_cost)
                )
              )}
            </strong>
          </div>
        </div>
      </section>

      {/* DELIVERY AND PAYMENT */}

      <div className="eco-order-grid">

        <section className="eco-order-card">
          <h2>
            <MapPin size={22} aria-hidden="true" />
            Delivery details
          </h2>

          <strong>
            {order.first_name} {order.last_name}
          </strong>

          <p>{order.address}</p>
          <p>{order.city}</p>
          <p>{order.postcode}</p>
          <p>{order.email}</p>

          {order.phone && <p>{order.phone}</p>}
        </section>

        <section className="eco-order-card">
          <h2>
            <CreditCard size={22} aria-hidden="true" />
            Payment details
          </h2>

          <strong>Simulated payment</strong>

          <p>
            This order was placed using EcoHome&apos;s
            demonstration checkout.
          </p>

          <p>No actual payment has been taken.</p>
        </section>

      </div>

      {/* RETURNS AND CUSTOMER SUPPORT */}

      <section className="eco-order-card">
        <h2>
          <CircleHelp size={22} aria-hidden="true" />
          Need help with your order?
        </h2>

        <p>
          Manage your returns or contact our customer
          support team for assistance.
        </p>

        <div className="eco-order-help-grid">

          {/* RETURNS */}

          <div className="eco-order-help-option">
            <div className="eco-order-help-icon">
              <RotateCcw size={26} aria-hidden="true" />
            </div>

            <h3>Returns &amp; Refunds</h3>

            <p>
              {delivered
                ? "Find out how to return an item from your order."
                : "Find out more about our returns and refunds process."}
            </p>

            <Link
              href={`/returns?orderId=${order.id}`}
              className="eco-order-primary"
            >
              {delivered
                ? "Request a Return"
                : "Returns Information"}
            </Link>

            {!delivered && (
              <p className="eco-order-return-note">
                {cancelled
                  ? "Cancelled orders are not eligible for returns."
                  : "You can request a return once your order has been delivered."}
              </p>
            )}
          </div>

          {/* CUSTOMER SUPPORT */}

          <div className="eco-order-help-option">
            <div className="eco-order-help-icon">
              <MessageCircle size={26} aria-hidden="true" />
            </div>

            <h3>Customer Support</h3>

            <p>
              Have a question about your order?
              Our customer support team is here to help.
            </p>

            <Link
              href="/contact"
              className="eco-order-secondary"
            >
              Contact Customer Support
            </Link>
          </div>

        </div>
      </section>

      {/* ORDER REFERENCE */}

      <div className="eco-order-reference">
        Full order reference: {order.id}
      </div>

      <Link
        href="/products"
        className="eco-order-back"
      >
        ← Continue shopping
      </Link>

    </main>
  );
}