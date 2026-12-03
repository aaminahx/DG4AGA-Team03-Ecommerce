
import Link from "next/link";

import {
  getReturns,
  RETURN_STATUSES,
  RETURN_STATUS_LABELS,
  gbp,
  dateFormat,
  type ReturnStatus,
} from "./data";

export default async function AdminReturns({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;

  const q =
    typeof params.q === "string"
      ? params.q.slice(0, 200)
      : "";

  const status = RETURN_STATUSES.includes(
    params.status as ReturnStatus
  )
    ? (params.status as ReturnStatus)
    : "";

  const all = await getReturns();

  // Return statistics.
  const pending = all.filter(
    (r) => r.status === "pending"
  ).length;

  const underReview = all.filter(
    (r) => r.status === "under_review"
  ).length;

  const approved = all.filter(
    (r) => r.status === "approved"
  ).length;

  const received = all.filter(
    (r) => r.status === "received"
  ).length;

  const rejected = all.filter(
    (r) => r.status === "rejected"
  ).length;

  const refunded = all.filter(
    (r) => r.status === "refunded"
  ).length;

  const totalRefunded = all
    .filter((r) => r.status === "refunded")
    .reduce(
      (sum, r) => sum + Number(r.refund_amount),
      0
    );

  // Search and filtering.
  const term = q.trim().toLowerCase();

  const rows = all.filter((request) => {
    const order = request.order_item.order;

    const searchable = [
      request.id,
      `#${request.id.slice(0, 8)}`,
      order.id,
      `#${order.id.slice(0, 8)}`,
      `${order.first_name} ${order.last_name}`,
      order.email,
      request.order_item.product_name,
      request.reason,
    ]
      .join(" ")
      .toLowerCase();

    return (
      (!status || request.status === status) &&
      (!term || searchable.includes(term))
    );
  });

  const filtering = Boolean(term || status);

  return (
    <>
      <header className="adm-head">
        <div>
          <h1>Returns &amp; Refunds</h1>

          <p className="adm-muted">
            {filtering
              ? `Showing ${rows.length} of ${all.length} return requests.`
              : "Review customer returns, manage refunds and restore eligible stock."}
          </p>
        </div>
      </header>

      {/* Return summary cards */}
      <section
        className="adm-stats"
        aria-label="Returns summary"
      >
        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            📦
          </span>

          <strong>{all.length}</strong>
          <span>Total returns</span>
          <small>{rejected} rejected</small>
        </article>

        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            📋
          </span>

          <strong>{pending + underReview}</strong>
          <span>Awaiting review</span>
          <small>
            {pending} pending · {underReview} under review
          </small>
        </article>

        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            🚚
          </span>

          <strong>{approved + received}</strong>
          <span>Awaiting completion</span>
          <small>
            {approved} approved · {received} received
          </small>
        </article>

        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true">
            💷
          </span>

          <strong>{gbp.format(totalRefunded)}</strong>
          <span>Total refunded</span>
          <small>{refunded} simulated refunds</small>
        </article>
      </section>

      {/* Search and filter */}
      <div className="adm-head adm-orders-toolbar">
        <div>
          <h2>All return requests</h2>

          <p className="adm-muted">
            {rows.length} return requests found
          </p>
        </div>

        <form
          className="adm-search"
          role="search"
          action="/admin/returns"
        >
          <label
            htmlFor="adm-return-status"
            className="sr-only"
          >
            Filter by return status
          </label>

          <select
            id="adm-return-status"
            name="status"
            defaultValue={status}
          >
            <option value="">All statuses</option>

            {RETURN_STATUSES.map((value) => (
              <option key={value} value={value}>
                {RETURN_STATUS_LABELS[value]}
              </option>
            ))}
          </select>

          <label
            htmlFor="adm-return-q"
            className="sr-only"
          >
            Search return requests
          </label>

          <input
            id="adm-return-q"
            name="q"
            defaultValue={q}
            placeholder="Search returns"
            maxLength={200}
          />

          <button type="submit">Apply</button>

          {filtering && (
            <Link
              href="/admin/returns"
              className="adm-clear"
            >
              Clear
            </Link>
          )}
        </form>
      </div>

      {/* Returns table */}
      {rows.length === 0 ? (
        <p className="adm-empty">
          {filtering ? (
            <>
              No returns match your filters.{" "}
              <Link href="/admin/returns">
                Clear filters
              </Link>
            </>
          ) : (
            "No customer return requests have been submitted yet."
          )}
        </p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table adm-orders-table adm-returns-table">
            <thead>
              <tr>
                <th scope="col">Return</th>
                <th scope="col">Customer</th>
                <th scope="col">Product</th>
                <th scope="col">Reason</th>
                <th scope="col">Date</th>
                <th scope="col">Refund amount</th>
                <th scope="col">Status</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((request) => {
                const item = request.order_item;
                const order = item.order;

                return (
                  <tr key={request.id}>
                    <td>
                      <Link
                        href={`/admin/returns/${request.id}`}
                        className="adm-product-link"
                      >
                        <strong>
                          #{request.id
                            .slice(0, 8)
                            .toUpperCase()}
                        </strong>
                      </Link>

                      <Link
                        href={`/admin/returns/${request.id}`}
                        className="adm-edit-link"
                      >
                        View return
                      </Link>

                      <small>
                        Order #
                        {order.id.slice(0, 8).toUpperCase()}
                      </small>
                    </td>

                    <td>
                      <strong>
                        {order.first_name} {order.last_name}
                      </strong>

                      <small>{order.email}</small>
                    </td>

                    <td>
                      <strong>{item.product_name}</strong>

                      <small>
                        Quantity: {request.quantity}
                      </small>
                    </td>

                    <td>{request.reason}</td>

                    <td>
                      {dateFormat.format(
                        new Date(request.created_at)
                      )}
                    </td>

                    <td>
                      <strong>
                        {gbp.format(
                          Number(request.refund_amount)
                        )}
                      </strong>

                      <small>
                        {request.status === "refunded"
                          ? "Refunded"
                          : request.status === "rejected"
                            ? "Not payable"
                            : "Proposed refund"}
                      </small>
                    </td>

                    <td>
                      <span
                        className={`adm-pill adm-return-${request.status}`}
                      >
                        {RETURN_STATUS_LABELS[request.status]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
