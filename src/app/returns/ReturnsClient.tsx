"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  RotateCcw,
  CheckCircle2,
  PoundSterling,
  ArrowRight,
  Package,
} from "lucide-react";

import { submitReturnRequest } from "./actions";

type ReturnProduct = {
  id: string;
  name: string;
  unitPrice: number;
  purchasedQuantity: number;
  availableQuantity: number;
};

type ReturnOrder = {
  id: string;
  date: string;
  products: ReturnProduct[];
};

type ReturnRequest = {
  id: string;
  orderId: string;
  product: string;
  quantity: number;
  reason: string;
  status: string;
  refundAmount: number;
  rejectionReason: string | null;
  date: string;
  refundedAt: string | null;
};

type ReturnsClientProps = {
  signedIn: boolean;
  orders: ReturnOrder[];
  requests: ReturnRequest[];
  initialOrderId: string;
  accountError?: string;
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  received: "Received",
  refunded: "Refunded",
};

const RETURN_REASONS = [
  "Item arrived damaged",
  "Wrong item received",
  "Item is faulty",
  "Not as described",
  "No longer needed",
  "Other",
];

const currency = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

function formatDate(date: string) {
  return new Date(date).toLocaleDateString(
    "en-GB",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Europe/London",
    }
  );
}

export default function ReturnsClient({
  signedIn,
  orders,
  requests,
  initialOrderId,
  accountError,
}: ReturnsClientProps) {
  const router = useRouter();

  const [orderId, setOrderId] =
    useState(initialOrderId);

  const [productId, setProductId] =
    useState("");

  const [quantity, setQuantity] =
    useState(1);

  const [reason, setReason] =
    useState("");

  const [description, setDescription] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [success, setSuccess] =
    useState(false);

  const [pending, startTransition] =
    useTransition();

  const selectedOrder = orders.find(
    (order) => order.id === orderId
  );

  const selectedProduct =
    selectedOrder?.products.find(
      (product) => product.id === productId
    );

  const validQuantity =
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <=
      (selectedProduct?.availableQuantity ?? 0);

  const estimatedRefund =
    selectedProduct && validQuantity
      ? selectedProduct.unitPrice * quantity
      : 0;

  function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (pending) return;

    setMessage("");
    setSuccess(false);

    if (
      !selectedProduct ||
      !reason ||
      !validQuantity
    ) {
      setMessage(
        "Please complete all required fields."
      );
      return;
    }

    const formData = new FormData();

    formData.set(
      "orderItemId",
      selectedProduct.id
    );

    formData.set(
      "quantity",
      String(quantity)
    );

    formData.set("reason", reason);

    formData.set(
      "description",
      description
    );

    startTransition(async () => {
      try {
        const result =
          await submitReturnRequest(formData);

        setSuccess(result.success);
        setMessage(result.message);

        if (result.success) {
          setOrderId("");
          setProductId("");
          setQuantity(1);
          setReason("");
          setDescription("");

          router.refresh();
        }
      } catch {
        setSuccess(false);

        setMessage(
          "Something went wrong. Please try again."
        );
      }
    });
  }

  return (
    <div className="returns-page">

      {/* HERO */}

      <section className="returns-hero">
        <div className="returns-hero-inner">
          <div>
            <span className="returns-eyebrow">
              ECOHOME CUSTOMER SERVICE
            </span>

            <h1>
              Returns &amp; Refunds<span>.</span>
            </h1>

            <div className="returns-title-underline" />

            <p>
              We want you to love your purchase.
              If something isn&apos;t quite right,
              we&apos;re here to help make your
              return simple and hassle-free.
            </p>
          </div>

          <div
            className="returns-hero-icon"
            aria-hidden="true"
          >
            <RotateCcw size={80} />
          </div>
        </div>
      </section>

      <div className="returns-container">

        {/* INFORMATION CARDS */}

        <section className="returns-benefits">

          <article className="returns-benefit-card">
            <span className="returns-icon">
              <RotateCcw aria-hidden="true" />
            </span>

            <h2>Easy returns</h2>

            <p>
              Submit your return request in just
              a few simple steps.
            </p>
          </article>

          <article className="returns-benefit-card">
            <span className="returns-icon">
              <CheckCircle2 aria-hidden="true" />
            </span>

            <h2>Request tracking</h2>

            <p>
              Stay updated as our team reviews
              your request.
            </p>
          </article>

          <article className="returns-benefit-card">
            <span className="returns-icon">
              <PoundSterling aria-hidden="true" />
            </span>

            <h2>Refund updates</h2>

            <p>
              Keep track of your refund progress
              in one place.
            </p>
          </article>

        </section>

        {/* RETURN FORM */}

        <section className="returns-form-section">

          <div className="returns-section-heading">
            <span className="returns-eyebrow">
              CUSTOMER RETURNS CENTRE
            </span>

            <h2>Start a return</h2>

            <p>
              Select an eligible order and tell
              us which item you would like to
              return.
            </p>
          </div>

          {/* SUBMISSION FEEDBACK */}

          {message && (
            <div
              className={
                success
                  ? "returns-success"
                  : "returns-error"
              }
              role={success ? "status" : "alert"}
            >
              <strong>
                {success
                  ? "Return request submitted!"
                  : "Unable to submit return"}
              </strong>

              <p>{message}</p>
            </div>
          )}

          {/* LOGIN REQUIRED */}

          {!signedIn ? (
            <div className="returns-empty">
              <Package
                size={36}
                aria-hidden="true"
              />

              <h3>Log in to start a return</h3>

              <p>
                Sign in to your EcoHome account
                to view your eligible orders
                and return requests.
              </p>

              <Link
                href="/login?next=/returns"
                className="returns-action-link"
              >
                Log in
              </Link>
            </div>

          ) : accountError ? (

            <div
              className="returns-error"
              role="alert"
            >
              {accountError}
            </div>

          ) : orders.length === 0 ? (

            <div className="returns-empty">
              <Package
                size={36}
                aria-hidden="true"
              />

              <h3>No eligible orders</h3>

              <p>
                You do not currently have any
                delivered products available
                to return.
              </p>

              <p>
                Once your order has been
                delivered, eligible products
                will appear here.
              </p>

              <Link
                href="/account"
                className="returns-action-link"
              >
                View my orders
              </Link>
            </div>

          ) : (

            <form
              className="returns-form"
              onSubmit={handleSubmit}
            >

              {/* ORDER SELECTION */}

              <div className="returns-field">
                <label htmlFor="return-order">
                  Select your order
                </label>

                <select
                  id="return-order"
                  value={
                    selectedOrder
                      ? orderId
                      : ""
                  }
                  disabled={pending}
                  onChange={(event) => {
                    setOrderId(
                      event.target.value
                    );

                    setProductId("");
                    setQuantity(1);
                  }}
                  required
                >
                  <option value="">
                    Choose an order
                  </option>

                  {orders.map((order) => (
                    <option
                      key={order.id}
                      value={order.id}
                    >
                      Order #
                      {order.id
                        .slice(0, 8)
                        .toUpperCase()}
                      {" — "}
                      {formatDate(order.date)}
                    </option>
                  ))}
                </select>
              </div>

              {/* PRODUCT SELECTION */}

              <div className="returns-field">
                <label htmlFor="return-product">
                  Product to return
                </label>

                <select
                  id="return-product"
                  value={
                    selectedProduct
                      ? productId
                      : ""
                  }
                  disabled={
                    !selectedOrder || pending
                  }
                  onChange={(event) => {
                    setProductId(
                      event.target.value
                    );

                    setQuantity(1);
                  }}
                  required
                >
                  <option value="">
                    Choose a product
                  </option>

                  {selectedOrder?.products.map(
                    (product) => (
                      <option
                        key={product.id}
                        value={product.id}
                      >
                        {product.name}
                        {" — "}
                        {product.availableQuantity}
                        {" available"}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* RETURN QUANTITY */}

              <div className="returns-field">
                <label htmlFor="return-quantity">
                  Quantity to return
                </label>

                <input
                  id="return-quantity"
                  type="number"
                  min={1}
                  max={
                    selectedProduct
                      ?.availableQuantity ?? 1
                  }
                  step={1}
                  value={
                    Number.isNaN(quantity)
                      ? ""
                      : quantity
                  }
                  disabled={
                    !selectedProduct || pending
                  }
                  onChange={(event) =>
                    setQuantity(
                      event.target.valueAsNumber
                    )
                  }
                  required
                />

                {selectedProduct && (
                  <small className="returns-field-note">
                    Purchased:{" "}
                    {selectedProduct.purchasedQuantity}
                    {" · "}
                    Available to return:{" "}
                    {selectedProduct.availableQuantity}
                  </small>
                )}
              </div>

              {/* RETURN REASON */}

              <div className="returns-field">
                <label htmlFor="return-reason">
                  Reason for return
                </label>

                <select
                  id="return-reason"
                  value={reason}
                  disabled={pending}
                  onChange={(event) =>
                    setReason(
                      event.target.value
                    )
                  }
                  required
                >
                  <option value="">
                    Select a reason
                  </option>

                  {RETURN_REASONS.map(
                    (returnReason) => (
                      <option
                        key={returnReason}
                        value={returnReason}
                      >
                        {returnReason}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* ADDITIONAL INFORMATION */}

              <div className="returns-field">
                <label htmlFor="return-description">
                  Additional information

                  <span className="optional-label">
                    {reason === "Other"
                      ? "Required"
                      : "Optional"}
                  </span>
                </label>

                <textarea
                  id="return-description"
                  rows={5}
                  maxLength={2000}
                  value={description}
                  disabled={pending}
                  required={reason === "Other"}
                  onChange={(event) =>
                    setDescription(
                      event.target.value
                    )
                  }
                  placeholder="Please tell us a little more about your return..."
                />

                <small className="returns-field-note">
                  {description.length}/2000 characters
                </small>
              </div>

              {/* ESTIMATED REFUND */}

              {selectedProduct && validQuantity && (
                <div className="returns-refund-estimate">
                  <div>
                    <strong>
                      Estimated refund
                    </strong>

                    <p>
                      Subject to approval and
                      inspection of the returned
                      product.
                    </p>
                  </div>

                  <strong className="returns-refund-value">
                    {currency.format(
                      estimatedRefund
                    )}
                  </strong>
                </div>
              )}

              {/* SUBMIT BUTTON */}

              <div className="returns-form-bottom">
                <p>
                  By submitting, you are requesting
                  a return. This does not automatically
                  approve a refund. All payments and
                  refunds are simulated.
                </p>

                <button
                  type="submit"
                  className="returns-submit"
                  disabled={
                    pending ||
                    !selectedProduct ||
                    !reason ||
                    !validQuantity ||
                    (
                      reason === "Other" &&
                      !description.trim()
                    )
                  }
                >
                  {pending
                    ? "Submitting..."
                    : "Submit return request"}

                  {!pending && (
                    <ArrowRight
                      size={18}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

            </form>
          )}
        </section>

        {/* RETURN HISTORY */}

        <section className="returns-history">

          <div className="returns-section-heading">
            <span className="returns-eyebrow">
              YOUR ACCOUNT
            </span>

            <h2>Your return requests</h2>

            <p>
              View the status of your previous
              return requests.
            </p>
          </div>

          {!signedIn ? (

            <div className="returns-empty">
              <RotateCcw
                size={32}
                aria-hidden="true"
              />

              <h3>Sign in to view your returns</h3>

              <p>
                Your return history is only
                available when you are logged in.
              </p>
            </div>

          ) : requests.length === 0 ? (

            <div className="returns-empty">
              <RotateCcw
                size={32}
                aria-hidden="true"
              />

              <h3>No return requests yet</h3>

              <p>
                Your submitted return requests
                will appear here.
              </p>
            </div>

          ) : (

            <div className="returns-request-list">

              {requests.map((request) => (
                <article
                  className="returns-request-card"
                  key={request.id}
                >
                  <div className="returns-request-info">

                    <span className="returns-request-id">
                      RET-
                      {request.id
                        .slice(0, 8)
                        .toUpperCase()}
                      {" · "}
                      {formatDate(request.date)}
                    </span>

                    <h3>{request.product}</h3>

                    <p>
                      Order #
                      {request.orderId
                        .slice(0, 8)
                        .toUpperCase()}
                      {" · "}
                      {request.reason}
                    </p>

                    <p>
                      Quantity: {request.quantity}
                    </p>

                    <p className="returns-history-refund">
                      {request.status === "refunded"
                        ? "Simulated refund processed: "
                        : request.status === "rejected"
                          ? "Refund amount: "
                          : "Expected refund: "}

                      <strong>
                        {currency.format(
                          request.status === "rejected"
                            ? 0
                            : request.refundAmount
                        )}
                      </strong>
                    </p>

                    {request.status === "rejected" &&
                      request.rejectionReason && (
                        <div className="returns-rejection-note">
                          <strong>
                            Reason for rejection
                          </strong>

                          <p>
                            {request.rejectionReason}
                          </p>
                        </div>
                      )}

                    {request.status === "refunded" &&
                      request.refundedAt && (
                        <p>
                          Processed on{" "}
                          {formatDate(
                            request.refundedAt
                          )}
                        </p>
                      )}

                    <Link
                      href={
                        `/account/orders/${request.orderId}`
                      }
                      className="returns-order-link"
                    >
                      View original order
                    </Link>

                  </div>

                  <span
                    className={
                      `returns-status returns-status-${
                        request.status.replaceAll(
                          "_",
                          "-"
                        )
                      }`
                    }
                  >
                    {STATUS_LABELS[request.status] ??
                      request.status}
                  </span>

                </article>
              ))}

            </div>
          )}
        </section>

        {/* HELP PANEL */}

        <section className="returns-help">
          <div>
            <span className="returns-eyebrow">
              WE&apos;RE HERE TO HELP
            </span>

            <h2>Need a little help?</h2>

            <p>
              Have a question about your order,
              return or refund? Our customer
              care team is happy to help.
            </p>
          </div>

          <Link
            href="/contact"
            className="returns-help-button"
          >
            Contact us
            {" →"}
          </Link>
        </section>

      </div>
    </div>
  );
}