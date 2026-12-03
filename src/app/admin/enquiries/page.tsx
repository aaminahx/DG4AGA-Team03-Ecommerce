
"use client";
import EnquiriesClient from "./EnquiriesClient";

export default function EnquiriesClient({
export default function AdminEnquiriesPage() {
  return (
    <main className="section">
      <h1>Customer Enquiries</h1>
      <EnquiriesClient enquiries={[]} />
    </main>
  );
}