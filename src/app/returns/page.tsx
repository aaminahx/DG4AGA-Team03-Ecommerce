import { createClient } from "@/lib/supabase/server";
import ReturnsClient from "./ReturnsClient";

export const dynamic = "force-dynamic";

type ReturnRow = {
  id: string;
  quantity: number;
  reason: string;
  status: string;
  refund_amount: number | null;
  rejection_reason: string | null;
  created_at: string;
  refunded_at: string | null;
  order_item: {
    product_name: string;
    order_id: string;
  };
};

export default async function ReturnsPage({
  searchParams,
}: {
  searchParams: Promise<{
    orderId?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  if (!supabase) {
    throw new Error(
      "The returns service is currently unavailable."
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  // Visitors must log in to view their return history
  // or submit a return request.
  if (authError || !user) {
    return (
      <ReturnsClient
        signedIn={false}
        orders={[]}
        requests={[]}
        initialOrderId=""
      />
    );
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_suspended")
      .eq("id", user.id)
      .single();

  // This check controls submitting new returns.
  // It should not prevent loading existing return history.
  const accountError =
    profileError ||
    !profile ||
    profile.role !== "customer" ||
    profile.is_suspended !== false
      ? "Your account is not currently eligible to submit return requests."
      : undefined;

  // Load existing returns directly from the returns table,
  // matching the query used by the working Account page.
  const {
    data: returnRows,
    error: returnsError,
  } = await supabase
    .from("returns")
    .select(`
      id,
      quantity,
      reason,
      status,
      refund_amount,
      rejection_reason,
      created_at,
      refunded_at,
      order_item:order_items!inner (
        product_name,
        order_id
      )
    `)
    .order("created_at", {
      ascending: false,
    });

  if (returnsError) {
    console.error(
      "Unable to retrieve customer return history:",
      returnsError.code
    );

    throw new Error(
      "Unable to load your returns. Please try again later."
    );
  }

  const rows = (returnRows ?? []) as unknown as ReturnRow[];

  const requests = rows.map((request) => ({
    id: request.id,
    orderId: request.order_item.order_id,
    product: request.order_item.product_name,
    quantity: Number(request.quantity),
    reason: request.reason,
    status: request.status,
    refundAmount: Number(request.refund_amount ?? 0),
    rejectionReason: request.rejection_reason,
    date: request.created_at,
    refundedAt: request.refunded_at,
  }));

  // Only eligible customer accounts can load orders
  // for submitting new return requests.
  let eligibleOrders: {
    id: string;
    date: string;
    products: {
      id: string;
      name: string;
      unitPrice: number;
      purchasedQuantity: number;
      availableQuantity: number;
    }[];
  }[] = [];

  if (!accountError) {
    const { data: orders, error: ordersError } =
      await supabase
        .from("orders")
        .select(`
          id,
          created_at,
          status,
          order_items (
            id,
            product_name,
            quantity,
            unit_price,
            returns (
              id,
              quantity,
              status
            )
          )
        `)
        .eq("user_id", user.id)
        .eq("status", "delivered")
        .order("created_at", {
          ascending: false,
        });

    if (ordersError) {
      console.error(
        "Unable to retrieve customer orders:",
        ordersError.code
      );

      throw new Error(
        "Unable to load your eligible orders. Please try again later."
      );
    }

    const customerOrders = orders ?? [];

    // Calculate how many units remain eligible for return.
    eligibleOrders = customerOrders
      .map((order) => ({
        id: order.id,
        date: order.created_at,

        products: order.order_items
          .map((item) => {
            const alreadyRequested =
              (item.returns ?? [])
                .filter(
                  (request) =>
                    request.status !== "rejected"
                )
                .reduce(
                  (total, request) =>
                    total + Number(request.quantity),
                  0
                );

            return {
              id: item.id,
              name: item.product_name,
              unitPrice: Number(item.unit_price),
              purchasedQuantity: Number(item.quantity),
              availableQuantity: Math.max(
                0,
                Number(item.quantity) -
                  alreadyRequested
              ),
            };
          })
          .filter(
            (item) => item.availableQuantity > 0
          ),
      }))
      .filter(
        (order) => order.products.length > 0
      );
  }

  // Preselect an eligible order when arriving
  // from the customer's order details page.
  const initialOrderId = eligibleOrders.some(
    (order) => order.id === params.orderId
  )
    ? params.orderId ?? ""
    : "";

  return (
    <ReturnsClient
      signedIn={true}
      orders={eligibleOrders}
      requests={requests}
      initialOrderId={initialOrderId}
      accountError={accountError}
    />
  );
}