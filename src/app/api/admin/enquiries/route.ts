
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUSES = ["new", "in_progress", "resolved"] as const;

type EnquiryStatus = (typeof STATUSES)[number];

async function getActiveAdmin() {
  const supabase = await createClient();

  if (!supabase) {
    return {
      error: "Authentication service unavailable.",
      status: 503 as const,
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: "Please log in to continue.",
      status: 401 as const,
    };
  }

  const { data: profile, error: profileError } = await supabase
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
      error: "You are not authorised to manage enquiries.",
      status: 403 as const,
    };
  }

  return { user, status: 200 as const };
}

export async function GET() {
  const auth = await getActiveAdmin();

  if ("error" in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    );
  }

  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("customer_enquiries")
      .select(
        "id, name, email, message, status, admin_reply, replied_at, replied_by, created_at, updated_at"
      )
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      console.error("Admin enquiries API GET failed:", error);

      return NextResponse.json(
        { error: "Unable to load enquiries." },
        { status: 500 }
      );
    }

    return NextResponse.json({ enquiries: data ?? [] });
  } catch (error) {
    console.error("Admin enquiries API GET error:", error);

    return NextResponse.json(
      { error: "Enquiries service unavailable." },
      { status: 503 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await getActiveAdmin();

  if ("error" in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    );
  }

  let body: unknown;

  try {
    const raw = await request.text();

    if (raw.length > 7000) {
      return NextResponse.json(
        { error: "Request is too large." },
        { status: 413 }
      );
    }

    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }

  const payload = body as Record<string, unknown>;

  const id = typeof payload.id === "string" ? payload.id : "";

  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid enquiry reference." },
      { status: 400 }
    );
  }

  const hasStatus = Object.prototype.hasOwnProperty.call(
    payload,
    "status"
  );

  const hasReply = Object.prototype.hasOwnProperty.call(
    payload,
    "reply"
  );

  if (hasStatus === hasReply) {
    return NextResponse.json(
      { error: "Choose one update to make." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();

    const { data: current, error: lookupError } = await admin
      .from("customer_enquiries")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      console.error("Enquiry lookup failed:", lookupError);

      return NextResponse.json(
        { error: "Unable to find this enquiry." },
        { status: 500 }
      );
    }

    if (!current) {
      return NextResponse.json(
        { error: "This enquiry could not be found." },
        { status: 404 }
      );
    }

    let updates: Record<string, unknown>;

    if (hasStatus) {
      if (
        typeof payload.status !== "string" ||
        !STATUSES.includes(payload.status as EnquiryStatus)
      ) {
        return NextResponse.json(
          { error: "Choose a valid enquiry status." },
          { status: 400 }
        );
      }

      updates = {
        status: payload.status,
        updated_at: new Date().toISOString(),
      };
    } else {
      const reply =
        typeof payload.reply === "string"
          ? payload.reply.trim()
          : "";

      if (reply.length < 2 || reply.length > 5000) {
        return NextResponse.json(
          {
            error:
              "Your response must be between 2 and 5,000 characters.",
          },
          { status: 400 }
        );
      }

      updates = {
        admin_reply: reply,
        replied_at: new Date().toISOString(),
        replied_by: auth.user.id,
        updated_at: new Date().toISOString(),
        ...(current.status === "new"
          ? { status: "in_progress" }
          : {}),
      };
    }

    const { data: enquiry, error: updateError } = await admin
      .from("customer_enquiries")
      .update(updates)
      .eq("id", id)
      .select(
        "id, name, email, message, status, admin_reply, replied_at, replied_by, created_at, updated_at"
      )
      .single();

    if (updateError || !enquiry) {
      console.error("Enquiry update failed:", updateError);

      return NextResponse.json(
        { error: "Unable to save this enquiry update." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      enquiry,
    });
  } catch (error) {
    console.error("Admin enquiries PATCH error:", error);

    return NextResponse.json(
      { error: "Enquiries service unavailable." },
      { status: 503 }
    );
  }
}
