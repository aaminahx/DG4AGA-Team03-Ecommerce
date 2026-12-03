
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  getReturn,
  getReturnHistory,
  RETURN_STATUS_LABELS,
  ITEM_CONDITION_LABELS,
  gbp,
  dateTimeFormat,
} from "../data";

import ReturnStatusForm from "./ReturnStatusForm";

export default async function AdminReturnDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const request = await getReturn(id);

  if (!request) {
    notFound();
  }

  const history = await getReturnHistory(id);

  const item = request.order_item;
  const order = item.order;

  const returnReference =
    request.id.slice(0, 8).toUpperCase();

  const orderReference =
    order.id.slice(0, 8).toUpperCase();

  const isComplete =
    request.status === "refunded" ||
    request.status === "rejected";

  return (
    <>
      {/* Page heading */}
      <Link
        href="/admin/returns"
        className="adm-return-back"
      >
        ← Back to returns
      </Link>

      <header className="adm-head">
        <div>
          <h1>Return #{returnReference}</h1>

          <p className="adm-muted">
            Submitted{" "}
            {dateTimeFormat.format(
              new Date(request.created_at)
            )}
          </p>
        </div>

        <span
          className={`adm-pill adm-return-${request.status}`}
        >
          {RETURN_STATUS_LABELS[request.status]}
        </span>
      </header>

      {/* Return summary */}
      <section
        className="adm-stats"
        aria-label="Return summary"
      >
        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            📦
          </span>

          <strong>{request.quantity}</strong>
          <span>Return quantity</span>

          <small>
            {item.quantity} originally purchased
          </small>
        </article>

        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            💷
          </span>

          <strong>
            {gbp.format(Number(request.refund_amount))}
          </strong>

          <span>
            {request.status === "refunded"
              ? "Amount refunded"
              : request.status === "rejected"
                ? "Rejected refund amount"
                : "Proposed refund"}
          </span>

          <small>Simulated payment</small>
        </article>

        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            📋
          </span>

          <strong>
            {request.item_condition
              ? ITEM_CONDITION_LABELS[
                  request.item_condition
                ]
              : "Pending"}
          </strong>

          <span>Item condition</span>
          <small>Recorded upon receipt</small>
        </article>

        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            🔄
          </span>

          <strong>{request.restock_quantity}</strong>
          <span>Units restocked</span>

          <small>Eligible inventory restored</small>
        </article>
      </section>

      {/* Main return details */}
      <div className="adm-return-grid">

        {/* Customer information */}
        <section className="adm-return-panel">
          <h2>Customer information</h2>

          <dl className="adm-return-details">
            <div>
              <dt>Customer name</dt>
              <dd>
                {order.first_name} {order.last_name}
              </dd>
            </div>

            <div>
              <dt>Email address</dt>
              <dd>{order.email}</dd>
            </div>

            <div>
              <dt>Customer account</dt>
              <dd>
                <Link
                  href={`/admin/customers/${order.user_id}`}
                  className="adm-product-link"
                >
                  View customer
                </Link>
              </dd>
            </div>
          </dl>
        </section>

        {/* Original order information */}
        <section className="adm-return-panel">
          <h2>Original order</h2>

          <dl className="adm-return-details">
            <div>
              <dt>Order reference</dt>
              <dd>
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="adm-product-link"
                >
                  #{orderReference}
                </Link>
              </dd>
            </div>

            <div>
              <dt>Order date</dt>
              <dd>
                {dateTimeFormat.format(
                  new Date(order.created_at)
                )}
              </dd>
            </div>

            <div>
              <dt>Order status</dt>
              <dd>
                <span
                  className={`adm-pill adm-order-${order.status}`}
                >
                  {order.status.charAt(0).toUpperCase() +
                    order.status.slice(1)}
                </span>
              </dd>
            </div>

            <div>
              <dt>Payment method</dt>
              <dd>Simulated payment</dd>
            </div>
          </dl>
        </section>

        {/* Returned product */}
        <section className="adm-return-panel">
          <h2>Returned product</h2>

          <dl className="adm-return-details">
            <div>
              <dt>Product name</dt>
              <dd>{item.product_name}</dd>
            </div>

            <div>
              <dt>Original unit price</dt>
              <dd>
                {gbp.format(Number(item.unit_price))}
              </dd>
            </div>

            <div>
              <dt>Purchased quantity</dt>
              <dd>{item.quantity}</dd>
            </div>

            <div>
              <dt>Returning quantity</dt>
              <dd>{request.quantity}</dd>
            </div>

            <div>
              <dt>Refund amount</dt>
              <dd>
                <strong>
                  {gbp.format(
                    Number(request.refund_amount)
                  )}
                </strong>
              </dd>
            </div>
          </dl>
        </section>

        {/* Return reason */}
        <section className="adm-return-panel">
          <h2>Return request</h2>

          <dl className="adm-return-details">
            <div>
              <dt>Reason for return</dt>
              <dd>{request.reason}</dd>
            </div>

            <div>
              <dt>Additional information</dt>
              <dd className="adm-return-description">
                {request.description ||
                  "No additional information provided."}
              </dd>
            </div>

            <div>
              <dt>Last updated</dt>
              <dd>
                {dateTimeFormat.format(
                  new Date(request.updated_at)
                )}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Rejection information */}
      {request.status === "rejected" && (
        <section className="adm-return-panel adm-return-rejected-panel">
          <h2>Return rejected</h2>

          <p>
            This return request has been rejected.
            No refund or stock adjustment has been made.
          </p>

          <dl className="adm-return-details">
            <div>
              <dt>Rejection reason</dt>
              <dd className="adm-return-description">
                {request.rejection_reason}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* Refund information */}
      {request.status === "refunded" && (
        <section className="adm-return-panel adm-return-refunded-panel">
          <h2>Refund completed</h2>

          <p>
            This return has been completed and a
            simulated refund has been recorded.
          </p>

          <dl className="adm-return-details">
            <div>
              <dt>Refund amount</dt>
              <dd>
                {gbp.format(
                  Number(request.refund_amount)
                )}
              </dd>
            </div>

            <div>
              <dt>Refunded on</dt>
              <dd>
                {request.refunded_at
                  ? dateTimeFormat.format(
                      new Date(request.refunded_at)
                    )
                  : "Not recorded"}
              </dd>
            </div>

            <div>
              <dt>Units restored to stock</dt>
              <dd>{request.restock_quantity}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* Return management */}
      <section className="adm-return-panel adm-return-management">
        <h2>Manage return</h2>

        {isComplete ? (
          <p className="adm-muted">
            This return has been closed.
            No further status changes are permitted.
          </p>
        ) : (
          <ReturnStatusForm
            key={`${request.id}-${request.status}`}
            returnId={request.id}
            currentStatus={request.status}
            quantity={request.quantity}
            itemCondition={request.item_condition}
            refundAmount={Number(request.refund_amount)}
          />
        )}
      </section>

      {/* Audit history */}
      <section className="adm-return-panel">
        <h2>Return activity history</h2>

        <p className="adm-muted">
          An audit record of all status changes
          and administrator actions.
        </p>

        {history.length === 0 ? (
          <p className="adm-empty">
            No activity has been recorded.
          </p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table adm-return-history">
              <thead>
                <tr>
                  <th scope="col">Date and time</th>
                  <th scope="col">Previous status</th>
                  <th scope="col">New status</th>
                  <th scope="col">Changed by</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>

              <tbody>
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {dateTimeFormat.format(
                        new Date(entry.changed_at)
                      )}
                    </td>

                    <td>
                      {entry.previous_status
                        ? RETURN_STATUS_LABELS[
                            entry.previous_status
                          ]
                        : "—"}
                    </td>

                    <td>
                      <span
                        className={`adm-pill adm-return-${entry.new_status}`}
                      >
                        {RETURN_STATUS_LABELS[
                          entry.new_status
                        ]}
                      </span>
                    </td>

                    <td>
                      <strong>
                        {entry.previous_status === null
                          ? "Customer"
                          : "Administrator"}
                      </strong>

                      <small title={entry.changed_by}>
                        ID:{" "}
                        {entry.changed_by
                          .slice(0, 8)
                          .toUpperCase()}
                      </small>
                    </td>

                    <td className="adm-return-description">
                      {entry.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
