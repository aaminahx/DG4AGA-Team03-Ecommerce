
"use client";

import { useActionState, useState } from "react";

import {
  updateReturnStatus,
  type ReturnActionState,
} from "../actions";

type ReturnStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "rejected"
  | "received"
  | "refunded";

type Props = {
  returnId: string;
  currentStatus: ReturnStatus;
  quantity: number;
  itemCondition: string | null;
  refundAmount: number;
};

const TRANSITIONS: Record<ReturnStatus, ReturnStatus[]> = {
  pending: ["under_review"],
  under_review: ["approved", "rejected"],
  approved: ["received"],
  received: ["refunded"],
  rejected: [],
  refunded: [],
};

const ACTION_LABELS: Record<ReturnStatus, string> = {
  pending: "Pending",
  under_review: "Start review",
  approved: "Approve return",
  rejected: "Reject return",
  received: "Mark as received",
  refunded: "Process simulated refund",
};

const CONDITIONS = [
  { value: "unopened", label: "Unopened" },
  { value: "resellable", label: "Resellable" },
  { value: "damaged", label: "Damaged" },
  { value: "faulty", label: "Faulty" },
  { value: "not_resellable", label: "Not resellable" },
];

const STATUS_GUIDANCE: Record<ReturnStatus, string> = {
  pending:
    "Start reviewing this customer's return request.",
  under_review:
    "Review the customer's reason and decide whether to approve or reject the return.",
  approved:
    "Wait until the returned item has arrived before recording its condition.",
  received:
    "Review the refund amount and confirm whether any items can be restored to stock.",
  rejected:
    "This return has been rejected.",
  refunded:
    "This return has been completed.",
};

const initialState: ReturnActionState = {};

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export default function ReturnStatusForm({
  returnId,
  currentStatus,
  quantity,
  itemCondition,
  refundAmount,
}: Props) {
  const availableActions = TRANSITIONS[currentStatus];

  const [newStatus, setNewStatus] = useState(
    availableActions[0] ?? ""
  );

  const [state, formAction, pending] = useActionState(
    updateReturnStatus,
    initialState
  );

  const [showPassword, setShowPassword] =
    useState(false);

  const [confirmRefund, setConfirmRefund] =
    useState(false);

  const [password, setPassword] = useState("");

  const [restockQuantity, setRestockQuantity] =
    useState("0");

  const isRejecting = newStatus === "rejected";
  const isReceiving = newStatus === "received";
  const isRefunding = newStatus === "refunded";

  const canRestock =
    itemCondition === "unopened" ||
    itemCondition === "resellable";

  if (availableActions.length === 0) {
    return (
      <p className="adm-muted">
        No further actions are available.
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="adm-return-form"
    >
      <input
        type="hidden"
        name="returnId"
        value={returnId}
      />

      <input
        type="hidden"
        name="expectedStatus"
        value={currentStatus}
      />

      <p className="adm-muted">
        {STATUS_GUIDANCE[currentStatus]}
      </p>

      <fieldset
        disabled={pending}
        className="adm-return-fieldset"
      >
        {/* Select the next action */}
        <div className="adm-return-field">
          <label htmlFor="return-new-status">
            Return action
          </label>

          <select
            id="return-new-status"
            name="newStatus"
            value={newStatus}
            onChange={(event) =>
              setNewStatus(
                event.target.value as ReturnStatus
              )
            }
            required
          >
            {availableActions.map((status) => (
              <option key={status} value={status}>
                {ACTION_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        {/* Rejection reason */}
        {isRejecting && (
          <>
            <div className="adm-return-warning">
              <strong>Rejecting this return</strong>

              <p>
                This will close the return request.
                No refund or stock adjustment will
                be made.
              </p>
            </div>

            <div className="adm-return-field">
              <label htmlFor="rejection-reason">
                Rejection reason
              </label>

              <textarea
                id="rejection-reason"
                name="rejectionReason"
                placeholder="Explain why this return has been rejected..."
                minLength={5}
                maxLength={1000}
                rows={4}
                required
                aria-invalid={
                  state.field === "rejectionReason"
                }
              />

              <small>
                This reason may be visible to the
                customer.
              </small>
            </div>
          </>
        )}

        {/* Item condition assessment */}
        {isReceiving && (
          <div className="adm-return-field">
            <label htmlFor="item-condition">
              Returned item condition
            </label>

            <select
              id="item-condition"
              name="itemCondition"
              defaultValue=""
              required
              aria-invalid={
                state.field === "itemCondition"
              }
            >
              <option value="" disabled>
                Select item condition
              </option>

              {CONDITIONS.map((condition) => (
                <option
                  key={condition.value}
                  value={condition.value}
                >
                  {condition.label}
                </option>
              ))}
            </select>

            <small>
              Inspect the returned items before
              recording their condition.
            </small>
          </div>
        )}

        {/* Secure refund processing */}
        {isRefunding && (
          <>
            <div className="adm-return-refund-summary">
              <span>Simulated refund amount</span>

              <strong>
                {gbp.format(refundAmount)}
              </strong>

              <small>
                Based on the original purchase price
                and returned quantity.
              </small>
            </div>

            {/* Inventory restoration */}
            {canRestock ? (
              <div className="adm-return-field">
                <label htmlFor="restock-quantity">
                  Quantity to restore to stock
                </label>

                <input
                  id="restock-quantity"
                  type="number"
                  name="restockQuantity"
                  min={0}
                  max={quantity}
                  step={1}
                  value={restockQuantity}
                  onChange={(event) =>
                    setRestockQuantity(
                      event.target.value
                    )
                  }
                  required
                  aria-invalid={
                    state.field === "restockQuantity"
                  }
                />

                <small>
                  Up to {quantity} unit
                  {quantity === 1 ? "" : "s"} can
                  be restored to available inventory.
                </small>
              </div>
            ) : (
              <>
                <input
                  type="hidden"
                  name="restockQuantity"
                  value="0"
                />

                <div className="adm-return-warning">
                  <strong>
                    Stock restoration unavailable
                  </strong>

                  <p>
                    The returned item condition does
                    not permit it to be returned to
                    available inventory.
                  </p>
                </div>
              </>
            )}

            {/* Refund confirmation */}
            <div className="adm-return-warning">
              <strong>
                Secure refund confirmation
              </strong>

              <p>
                This action will close the return,
                record a simulated refund and restore
                any eligible inventory. It cannot be
                reversed through this form.
              </p>
            </div>

            <label className="adm-return-confirm">
              <input
                type="checkbox"
                name="confirmRefund"
                value="yes"
                checked={confirmRefund}
                onChange={(event) =>
                  setConfirmRefund(
                    event.target.checked
                  )
                }
                required
              />

              <span>
                I confirm that this simulated refund
                and any selected stock restoration
                should be processed.
              </span>
            </label>

            {/* Administrator password */}
            <div className="adm-return-field">
              <label htmlFor="refund-admin-password">
                Administrator password
              </label>

              <div className="adm-return-password">
                <input
                  id="refund-admin-password"
                  name="adminPassword"
                  type={
                    showPassword ? "text" : "password"
                  }
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  maxLength={1024}
                  required
                  aria-invalid={
                    state.field === "adminPassword"
                  }
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <small>
                Your password is required to verify
                your identity before processing the
                refund.
              </small>
            </div>
          </>
        )}

        {/* Internal administrator notes */}
        <div className="adm-return-field">
          <label htmlFor="return-notes">
            Internal administrator notes (optional)
          </label>

          <textarea
            id="return-notes"
            name="notes"
            placeholder="Add any relevant information..."
            rows={4}
            maxLength={1800}
            aria-invalid={state.field === "notes"}
          />

          <small>
            Notes are stored in the administrator
            audit history.
          </small>
        </div>

        {/* Action feedback */}
        {state.error && (
          <div
            className="adm-return-error"
            role="alert"
          >
            {state.error}
          </div>
        )}

        {state.success && state.message && (
          <div
            className="adm-return-success"
            role="status"
          >
            {state.message}
          </div>
        )}

        {/* Submit action */}
        <button
          type="submit"
          className={`adm-return-submit ${
            isRejecting || isRefunding
              ? "adm-return-submit-danger"
              : ""
          }`}
          disabled={
            pending ||
            state.success === true ||
            (isRefunding &&
              (!confirmRefund || !password))
          }
        >
          {pending
            ? "Processing..."
            : ACTION_LABELS[newStatus as ReturnStatus]}
        </button>
      </fieldset>
    </form>
  );
}
