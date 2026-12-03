
"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createAuthClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

const STATUSES = [
  "pending",
  "under_review",
  "approved",
  "rejected",
  "received",
  "refunded",
] as const;

type ReturnStatus = (typeof STATUSES)[number];

export type ReturnActionState = {
  success?: boolean;
  error?: string;
  message?: string;
  field?: string;
};

const TRANSITIONS: Record<ReturnStatus, ReturnStatus[]> = {
  pending: ["under_review"],
  under_review: ["approved", "rejected"],
  approved: ["received"],
  received: ["refunded"],
  rejected: [],
  refunded: [],
};

const CONDITIONS = [
  "unopened",
  "resellable",
  "damaged",
  "faulty",
  "not_resellable",
];

const VALID_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function updateReturnStatus(
  _previousState: ReturnActionState,
  formData: FormData
): Promise<ReturnActionState> {
  const supabase = await createClient();

  if (!supabase) {
    return {
      error: "Unable to connect. Please try again.",
    };
  }

  // Verify the signed-in user.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: "Please log in to continue.",
    };
  }

  // Verify active administrator permissions.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role, is_suspended")
      .eq("id", user.id)
      .single();

  if (
    profileError ||
    profile?.role !== "admin" ||
    profile.is_suspended !== false
  ) {
    return {
      error: "You are not authorised to manage returns.",
    };
  }

  // Read submitted form values.
  const returnId = formData.get("returnId");
  const expectedStatus = formData.get("expectedStatus");
  const newStatus = formData.get("newStatus");

  const rejectionReason = String(
    formData.get("rejectionReason") ?? ""
  ).trim();

  const itemCondition = String(
    formData.get("itemCondition") ?? ""
  ).trim();

  const notes = String(
    formData.get("notes") ?? ""
  ).trim();

  // Validate the return reference.
  if (
    typeof returnId !== "string" ||
    !VALID_ID.test(returnId)
  ) {
    return {
      error: "Invalid return reference.",
    };
  }

  // Validate submitted statuses.
  if (
    typeof expectedStatus !== "string" ||
    typeof newStatus !== "string" ||
    !STATUSES.includes(expectedStatus as ReturnStatus) ||
    !STATUSES.includes(newStatus as ReturnStatus)
  ) {
    return {
      error: "Invalid return status.",
    };
  }

  // Validate the requested status transition.
  if (
    !TRANSITIONS[expectedStatus as ReturnStatus].includes(
      newStatus as ReturnStatus
    )
  ) {
    return {
      error: "This status change is not permitted.",
    };
  }

  // Validate administrator notes.
  if (notes.length > 1800) {
    return {
      error: "Notes must not exceed 1800 characters.",
      field: "notes",
    };
  }

  // Require a reason when rejecting a return.
  if (
    newStatus === "rejected" &&
    (
      rejectionReason.length < 5 ||
      rejectionReason.length > 1000
    )
  ) {
    return {
      error:
        "Please provide a rejection reason between 5 and 1000 characters.",
      field: "rejectionReason",
    };
  }

  // Require item condition when receiving a return.
  if (
    newStatus === "received" &&
    !CONDITIONS.includes(itemCondition)
  ) {
    return {
      error: "Please select a valid item condition.",
      field: "itemCondition",
    };
  }

  // Retrieve the current return from the database.
  const { data: request, error: returnError } =
    await supabase
      .from("returns")
      .select("id, status, quantity, item_condition")
      .eq("id", returnId)
      .maybeSingle();

  if (returnError || !request) {
    return {
      error: "Unable to find this return request.",
    };
  }

  // Prevent updates using outdated page information.
  if (request.status !== expectedStatus) {
    return {
      error:
        "This return has changed. Please refresh and try again.",
    };
  }

  let error: { message: string } | null = null;

  // Refunds require additional security checks.
  if (newStatus === "refunded") {
    if (formData.get("confirmRefund") !== "yes") {
      return {
        error: "Please confirm the simulated refund.",
      };
    }

    const restockValue =
      formData.get("restockQuantity") ?? "0";

    if (
      typeof restockValue !== "string" ||
      !/^\d+$/.test(restockValue)
    ) {
      return {
        error: "Invalid restock quantity.",
        field: "restockQuantity",
      };
    }

    const restockQuantity = Number(restockValue);

    if (
      !Number.isSafeInteger(restockQuantity) ||
      restockQuantity < 0 ||
      restockQuantity > request.quantity
    ) {
      return {
        error:
          "Restock quantity cannot exceed the returned quantity.",
        field: "restockQuantity",
      };
    }

    if (
      restockQuantity > 0 &&
      !["unopened", "resellable"].includes(
        request.item_condition ?? ""
      )
    ) {
      return {
        error:
          "Only unopened or resellable items can be restocked.",
        field: "restockQuantity",
      };
    }

    // Require administrator password.
    const password = formData.get("adminPassword");

    if (
      typeof password !== "string" ||
      password.length === 0 ||
      password.length > 1024
    ) {
      return {
        error: "Please enter your administrator password.",
        field: "adminPassword",
      };
    }

    if (!user.email) {
      return {
        error: "Unable to verify your administrator account.",
      };
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !anonKey) {
      return {
        error: "Authentication service unavailable.",
      };
    }

    // Verify the password using a separate client.
    // This avoids replacing the current admin session.
    const verificationClient = createAuthClient(
      url,
      anonKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    const {
      data: verification,
      error: verificationError,
    } = await verificationClient.auth.signInWithPassword({
      email: user.email,
      password,
    });

    if (
      verificationError ||
      verification.user?.id !== user.id ||
      !verification.session
    ) {
      return {
        error:
          "Password verification failed. Please try again.",
        field: "adminPassword",
      };
    }

    // Remove the temporary verification session.
    const { error: signOutError } =
      await verificationClient.auth.signOut({
        scope: "local",
      });

    if (signOutError) {
      return {
        error: "Unable to complete secure verification.",
      };
    }

    // Only use the privileged client after verification.
    try {
      const adminClient = createAdminClient();

      const result = await adminClient.rpc(
        "refund_return_verified",
        {
          p_return_id: returnId,
          p_admin_id: user.id,
          p_restock_quantity: restockQuantity,
          p_notes: notes || null,
        }
      );

      error = result.error;
    } catch {
      return {
        error: "Secure refund service unavailable.",
      };
    }
  } else {
    // Normal return management updates.
    const result = await supabase.rpc(
      "update_return_status",
      {
        p_return_id: returnId,
        p_expected_status: expectedStatus,
        p_new_status: newStatus,
        p_rejection_reason:
          newStatus === "rejected"
            ? rejectionReason
            : null,
        p_item_condition:
          newStatus === "received"
            ? itemCondition
            : null,
        p_notes: notes || null,
      }
    );

    error = result.error;
  }

  // Handle database errors.
  if (error) {
    if (
      error.message ===
      "Return status has changed. Refresh and try again."
    ) {
      return {
        error:
          "This return has changed. Please refresh and try again.",
      };
    }

    if (
      error.message ===
      "This return has already been refunded"
    ) {
      return {
        error: "This return has already been refunded.",
      };
    }

    return {
      error:
        "Unable to update this return. Please refresh and try again.",
    };
  }

  // Refresh affected website pages.
  revalidatePath("/admin");
  revalidatePath("/admin/returns");
  revalidatePath(`/admin/returns/${returnId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/products");
  revalidatePath("/products", "layout");
  revalidatePath("/returns");
  revalidatePath("/account");

  // Return appropriate success messages.
  const messages: Record<ReturnStatus, string> = {
    pending: "Return request updated.",
    under_review: "Return is now under review.",
    approved: "Return request approved successfully.",
    rejected: "Return request rejected successfully.",
    received: "Returned item received and condition recorded.",
    refunded:
      "Simulated refund processed successfully. Eligible stock has been restored.",
  };

  return {
    success: true,
    message: messages[newStatus as ReturnStatus],
  };
}
