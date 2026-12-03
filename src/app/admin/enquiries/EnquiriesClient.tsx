"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, Mail, MessageSquareText, Clock3, CheckCircle2, Send, RefreshCw } from "lucide-react";

export type EnquiryStatus = "new" | "in_progress" | "resolved";

export type Enquiry = {
  id: string;
  name: string;
  email: string;
  message: string;
  status: EnquiryStatus;
  admin_reply: string | null;
  replied_at: string | null;
  replied_by: string | null;
  created_at: string;
  updated_at: string;
};

const STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : DATE_FORMAT.format(date);
}

export default function EnquiriesClient({
  initialEnquiries,
}: {
  initialEnquiries: Enquiry[];
}) {
  const router = useRouter();
  const [enquiries, setEnquiries] = useState(initialEnquiries);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialEnquiries[0]?.id ?? null
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | EnquiryStatus>("all");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyStatus, setBusyStatus] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setEnquiries(initialEnquiries);
    setSelectedId((current) =>
      current && initialEnquiries.some((item) => item.id === current)
        ? current
        : initialEnquiries[0]?.id ?? null
    );
  }, [initialEnquiries]);

  const counts = useMemo(() => ({
    total: enquiries.length,
    new: enquiries.filter((item) => item.status === "new").length,
    inProgress: enquiries.filter((item) => item.status === "in_progress").length,
    resolved: enquiries.filter((item) => item.status === "resolved").length,
  }), [enquiries]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      const matchesStatus = filter === "all" || item.status === filter;
      const matchesSearch = !term ||
        [item.name, item.email, item.message, item.id]
          .join(" ")
          .toLowerCase()
          .includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [enquiries, filter, search]);

  const selected = enquiries.find((item) => item.id === selectedId) ?? null;

  async function updateStatus(status: EnquiryStatus) {
    if (!selected) return;
    setBusyStatus(true);
    setError("");
    setFeedback("");

    try {
      const response = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update the enquiry.");

      setEnquiries((current) => current.map((item) =>
        item.id === selected.id ? { ...item, ...result.enquiry } : item
      ));
      setFeedback("Enquiry status updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the enquiry.");
    } finally {
      setBusyStatus(false);
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const cleanReply = reply.trim();
    if (cleanReply.length < 2 || cleanReply.length > 5000) {
      setError("Your reply must be between 2 and 5,000 characters.");
      return;
    }

    setBusy(true);
    setError("");
    setFeedback("");

    try {
      const response = await fetch("/api/admin/enquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, reply: cleanReply }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the reply.");

      setEnquiries((current) => current.map((item) =>
        item.id === selected.id ? { ...item, ...result.enquiry } : item
      ));
      setReply("");
      setFeedback("Reply saved to the enquiry. It has not been emailed to the customer.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the reply.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="adm-enquiries-page">
      <header className="adm-head">
        <div>
          <h1>Customer Enquiries</h1>
          <p className="adm-muted">Review customer messages and record your team's responses.</p>
        </div>
        <button
          type="button"
          className="adm-enquiries-refresh"
          onClick={() => router.refresh()}
          aria-label="Refresh enquiries"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      <section className="adm-stats adm-enquiry-stats" aria-label="Enquiry summary">
        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true"><MessageSquareText size={20} /></span>
          <strong>{counts.total}</strong><span>Total enquiries</span><small>All customer messages</small>
        </article>
        <article className="adm-stat adm-enquiry-stat-new">
          <span className="adm-ico" aria-hidden="true"><Mail size={20} /></span>
          <strong>{counts.new}</strong><span>New</span><small>Not yet actioned</small>
        </article>
        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true"><Clock3 size={20} /></span>
          <strong>{counts.inProgress}</strong><span>In progress</span><small>Being handled by the team</small>
        </article>
        <article className="adm-stat">
          <span className="adm-ico" aria-hidden="true"><CheckCircle2 size={20} /></span>
          <strong>{counts.resolved}</strong><span>Resolved</span><small>Marked as complete</small>
        </article>
      </section>

      <div className="adm-enquiries-toolbar">
        <label className="adm-enquiries-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search enquiries</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, email or message"
          />
        </label>
        <label className="adm-enquiries-filter">
          <span className="sr-only">Filter enquiries by status</span>
          <select value={filter} onChange={(event) => setFilter(event.target.value as "all" | EnquiryStatus)}>
            <option value="all">All statuses</option>
            <option value="new">New</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
        <span className="adm-enquiries-result-count">{filtered.length} of {enquiries.length} enquiries</span>
      </div>

      {error && <p className="adm-enquiries-alert" role="alert">{error}</p>}
      {feedback && <p className="adm-enquiries-success" role="status">{feedback}</p>}

      {enquiries.length === 0 ? (
        <div className="adm-enquiries-empty">
          <MessageSquareText size={32} />
          <h2>No enquiries yet</h2>
          <p>Messages submitted through the customer contact form will appear here.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="adm-enquiries-empty">
          <Search size={30} />
          <h2>No matching enquiries</h2>
          <p>Try a different search term or status filter.</p>
          <button type="button" onClick={() => { setSearch(""); setFilter("all"); }}>Clear filters</button>
        </div>
      ) : (
        <div className="adm-enquiries-layout">
          <div className="adm-enquiries-list" aria-label="Enquiry results">
            {filtered.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`adm-enquiry-card${selectedId === item.id ? " is-selected" : ""}`}
                onClick={() => { setSelectedId(item.id); setReply(""); setError(""); setFeedback(""); }}
                aria-pressed={selectedId === item.id}
              >
                <span className="adm-enquiry-card-top">
                  <strong>{item.name}</strong>
                  <span className={`adm-enquiry-status adm-enquiry-status-${item.status}`}>{STATUS_LABELS[item.status]}</span>
                </span>
                <span className="adm-enquiry-card-email">{item.email}</span>
                <span className="adm-enquiry-card-message">{item.message}</span>
                <span className="adm-enquiry-card-date">{formatDate(item.created_at)}</span>
              </button>
            ))}
          </div>

          {selected && (
            <article className="adm-enquiry-detail">
              <div className="adm-enquiry-detail-header">
                <div>
                  <span className="adm-enquiry-reference">Enquiry #{selected.id.slice(0, 8).toUpperCase()}</span>
                  <h2>{selected.name}</h2>
                  <a href={`mailto:${selected.email}`}>{selected.email}</a>
                </div>
                <span className={`adm-enquiry-status adm-enquiry-status-${selected.status}`}>{STATUS_LABELS[selected.status]}</span>
              </div>

              <div className="adm-enquiry-meta">Received {formatDate(selected.created_at)}</div>
              <section className="adm-enquiry-message-panel">
                <h3>Customer message</h3>
                <p>{selected.message}</p>
              </section>

              <div className="adm-enquiry-status-control">
                <label htmlFor="enquiry-status">Enquiry status</label>
                <select
                  id="enquiry-status"
                  value={selected.status}
                  disabled={busyStatus}
                  onChange={(event) => updateStatus(event.target.value as EnquiryStatus)}
                >
                  <option value="new">New</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <section className="adm-enquiry-reply-section">
                <h3>Admin response</h3>
                {selected.admin_reply ? (
                  <div className="adm-enquiry-saved-reply">
                    <p>{selected.admin_reply}</p>
                    {selected.replied_at && <small>Saved {formatDate(selected.replied_at)}</small>}
                  </div>
                ) : (
                  <p className="adm-muted">No response has been recorded yet.</p>
                )}
                <form onSubmit={submitReply}>
                  <label htmlFor="enquiry-reply">{selected.admin_reply ? "Update response" : "Write a response"}</label>
                  <textarea
                    id="enquiry-reply"
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    rows={5}
                    maxLength={5000}
                    placeholder="Write the response your team would send to the customer..."
                  />
                  <div className="adm-enquiry-reply-footer">
                    <small>{reply.length}/5000 characters</small>
                    <button type="submit" disabled={busy || reply.trim().length < 2}>
                      <Send size={16} /> {busy ? "Saving..." : "Save response"}
                    </button>
                  </div>
                  <p className="adm-enquiry-simulation-note">Simulation only: saving a response records it in the admin system. It does not send an email.</p>
                </form>
              </section>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
