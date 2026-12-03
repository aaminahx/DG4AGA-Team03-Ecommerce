"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const RETURN_REASONS = [
  "Item arrived damaged",
  "Wrong item received",
  "Item is faulty",
  "Not as described",
  "No longer needed",
  "Other",
];

export async function submitReturnRequest(
  formData: FormData
): Promise<{
  success: boolean;
  message: string;
}> {
  const supabase = await createClient();

  if (!supabase) {
    return {
      success: false,
      message: "The returns service is currently unavailable.",
    };
  }

  // Verify the signed-in customer.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      message: "Please log in before requesting a return.",
    };
  }

  // Verify account permissions.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_suspended")
      .eq("id", user.id)
      .single();

  if (
    profileError ||
    !profile ||
    profile.role !== "customer" ||
    profile.is_suspended !== false
  ) {
    return {
      success: false,
      message: "Your account cannot submit return requests.",
    };
  }

  // Retrieve and validate submitted information.
  const orderItemId = String(
    formData.get("orderItemId") ?? ""
  );

  const quantity = Number(
    formData.get("quantity")
  );

  const reason = String(
    formData.get("reason") ?? ""
  );

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(orderItemId)) {
    return {
      success: false,
      message: "Please select a valid product.",
    };
  }

  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 100
  ) {
    return {
      success: false,
      message: "Please enter a valid return quantity.",
    };
  }

  if (!RETURN_REASONS.includes(reason)) {
    return {
      success: false,
      message: "Please select a valid return reason.",
    };
  }

  if (description.length > 2000) {
    return {
      success: false,
      message: "Additional information must not exceed 2,000 characters.",
    };
  }

  if (reason === "Other" && !description) {
    return {
      success: false,
      message: "Please provide additional information about your return.",
    };
  }

  // Submit through the secured Supabase function.
  // Supabase verifies ownership, delivery status,
  // available return quantity and refund amount.

  const { error } = await supabase.rpc(
    "request_return",
    {
      p_order_item_id: orderItemId,
      p_quantity: quantity,
      p_reason: reason,
      p_description: description || null,
    }
  );

  if (error) {
    console.error(
      "Return request failed:",
      error.code
    );

    return {
      success: false,
      message:
        "Unable to submit your return. Please check that the order has been delivered and that the requested quantity is still eligible.",
    };
  }

  // Refresh affected pages.
  revalidatePath("/returns");
  revalidatePath("/account");
  revalidatePath("/account/orders/[id]", "page");
  revalidatePath("/admin/returns");
  revalidatePath("/admin");

  return {
    success: true,
    message:
      "Your return request has been submitted successfully. You can track its progress below.",
  };
}