import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import EnquiriesClient, { type Enquiry } from "./EnquiriesClient";

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage() {
  const supabase = await createClient();

  if (!supabase) redirect("/login?next=/admin/enquiries");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin/enquiries");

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
    redirect("/");
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("customer_enquiries")
    .select(
      "id, name, email, message, status, admin_reply, replied_at, replied_by, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Admin enquiries load failed:", error);
    return (
      <section className="adm-enquiries-page">
        <header className="adm-head">
          <div>
            <h1>Customer Enquiries</h1>
            <p className="adm-muted">The enquiries inbox could not be loaded.</p>
          </div>
        </header>
        <p className="adm-enquiries-alert" role="alert">
          We could not load enquiries. Check that the customer enquiries database setup has been run in Supabase, then refresh this page.
        </p>
      </section>
    );
  }

  return (
    <EnquiriesClient initialEnquiries={(data ?? []) as Enquiry[]} />
  );
}
