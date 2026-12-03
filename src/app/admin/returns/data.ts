
import "server-only";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const RETURN_STATUSES = [
  "pending",
  "under_review",
  "approved",
  "rejected",
  "received",
  "refunded",
] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  pending: "Pending",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  received: "Received",
  refunded: "Refunded",
};

export const ITEM_CONDITION_LABELS: Record<string, string> = {
  unopened: "Unopened",
  resellable: "Resellable",
  damaged: "Damaged",
  faulty: "Faulty",
  not_resellable: "Not resellable",
};

export type ReturnRecord = {
  id: string;
  order_item_id: string;
  quantity: number;
  reason: string;
  description: string | null;
  status: ReturnStatus;
  refund_amount: number;
  rejection_reason: string | null;
  item_condition: string | null;
  restock_quantity: number;
  created_at: string;
  updated_at: string;
  refunded_at: string | null;

  order_item: {
    id: string;
    order_id: string;
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: number;

    order: {
      id: string;
      user_id: string;
      first_name: string;
      last_name: string;
      email: string;
      status: string;
      payment_status: string;
      created_at: string;
    };
  };
};

export type ReturnHistory = {
  id: string;
  return_id: string;
  previous_status: ReturnStatus | null;
  new_status: ReturnStatus;
  changed_by: string;
  notes: string | null;
  changed_at: string;
};

const RETURN_SELECT = `
  id,
  order_item_id,
  quantity,
  reason,
  description,
  status,
  refund_amount,
  rejection_reason,
  item_condition,
  restock_quantity,
  created_at,
  updated_at,
  refunded_at,
  order_item:order_items!inner (
    id,
    order_id,
    product_id,
    product_name,
    quantity,
    unit_price,
    order:orders!inner (
      id,
      user_id,
      first_name,
      last_name,
      email,
      status,
      payment_status,
      created_at
    )
  )
`;

export const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/London",
});

export const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

// Verify that the current user is an active administrator.
async function requireAdmin() {
  const supabase = await createClient();

  if (!supabase) redirect("/login");

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_suspended")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin" ||
    profile.is_suspended !== false
  ) {
    redirect("/");
  }

  return supabase;
}

// Retrieve all customer return requests.
export async function getReturns(): Promise<ReturnRecord[]> {
  const supabase = await requireAdmin();

  const { data, error } = await supabase
    .from("returns")
    .select(RETURN_SELECT)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load returns:", error.code);
    throw new Error("Unable to load return requests.");
  }

  return (data ?? []) as unknown as ReturnRecord[];
}

// Retrieve an individual return request.
export async function getReturn(
  returnId: string
): Promise<ReturnRecord | null> {
  const supabase = await requireAdmin();

  const validId =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!validId.test(returnId)) {
    return null;
  }

  const { data, error } = await supabase
    .from("returns")
    .select(RETURN_SELECT)
    .eq("id", returnId)
    .maybeSingle();

  if (error) {
    console.error("Unable to load return:", error.code);
    throw new Error("Unable to load this return request.");
  }

  return data as unknown as ReturnRecord | null;
}

// Retrieve the audit history for a return request.
export async function getReturnHistory(
  returnId: string
): Promise<ReturnHistory[]> {
  const supabase = await requireAdmin();

  const { data, error } = await supabase
    .from("return_status_history")
    .select(`
      id,
      return_id,
      previous_status,
      new_status,
      changed_by,
      notes,
      changed_at
    `)
    .eq("return_id", returnId)
    .order("changed_at", { ascending: false });

  if (error) {
    console.error("Unable to load return history:", error.code);
    throw new Error("Unable to load return history.");
  }

  return (data ?? []) as ReturnHistory[];
}
