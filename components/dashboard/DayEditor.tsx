"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {saveSampleDay} from "@/lib/demo/client"
import { saveDay } from "@/app/dashboard/actions";
import type { Metric } from "./Analytics";

const inr2 = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function rupeeString(paise: number) {
  return (paise / 100).toFixed(2);
}

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

type Fields = { revenue: string; orders: string; newCustomers: string; spend: string };

function fieldsFrom(r: Metric | null): Fields {
  return r
    ? {
        revenue: rupeeString(r.revenue_paise),
        orders: String(r.orders),
        newCustomers: r.new_customers != null ? String(r.new_customers) : "",
        spend: r.spend_paise != null ? rupeeString(r.spend_paise) : "",
      }
    : { revenue: "", orders: "", newCustomers: "", spend: "" };
}

export default function DayEditor({
  demo,day: initialDay,
  existing,
  today,
  minDay,
  rows,
  onClose,
}: {
  demo?:boolean;day: string;
  existing: Metric | null;
  today: string;
  minDay: string;
  rows: Metric[];
  onClose: () => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [day, setDay] = useState(initialDay || today);
  const [fields, setFields] = useState<Fields>(fieldsFrom(existing));
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Latest revision record for the selected date from rows.
  const current: Metric | null = useMemo(() => {
    const matches = rows.filter((r) => r.day === day);
    if (matches.length === 0) return null;
    return matches.reduce((a, b) => (b.revision > a.revision ? b : a));
  }, [rows, day]);

  const isEdit = current !== null;

  // Pre-fill on every date change / record change (covers two unlogged days too).
  useEffect(() => {
    setFields(fieldsFrom(current));
    setError(null);
  }, [day, current]);

  // Strict-mode-safe: mount effect only opens; JSX onClose handles closing.
  useEffect(() => {
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) dlg.showModal();
  }, []);

  function handleCancel() {
    if (saving) return;
    dialogRef.current?.close();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return; // prevent duplicate saves
    if (!day) {
      setError("Pick a date first.");
      return;
    }
    setSaving(true);
    setError(null);
    setStatus("Saving…");
    try {
      const result = await (demo?saveSampleDay:saveDay)({
        day,
        revenue: fields.revenue.trim(),
        orders: fields.orders.trim(),
        newCustomers: fields.newCustomers.trim(),
        spend: fields.spend.trim(),
        revision: current?.revision ?? 0,
      });
      if (result.ok) {
        setStatus("Saved.");
        if(!demo)router.refresh();
        dialogRef.current?.close(); // triggers JSX onClose -> parent unmount
      } else {
        setStatus(null);
        setSaving(false);
        setError(result.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      setStatus(null);
      setSaving(false);
      setError("Unable to connect. Please check your internet connection and try again.");
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="ll-dialog"
      aria-labelledby="ll-day-editor-title"
      onClose={onClose}
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="ll-dialog-head">
          <h2 id="ll-day-editor-title" className="ll-dialog-title">
            {isEdit ? "Edit day" : "Log a day"}
          </h2>
          <button type="button" className="ll-btn ll-btn-ghost" onClick={handleCancel} aria-label="Close" disabled={saving}>
            ✕
          </button>
        </div>

        {isEdit && (
          <p className="ll-dialog-note">
            You are editing {shortDate(current.day)} — currently{" "}
            {inr2.format(current.revenue_paise / 100)} · {current.orders} orders.
          </p>
        )}

        <div className="ll-field">
          <label htmlFor="ll-de-day">Date</label>
          <input
            id="ll-de-day"
            type="date"
            required
            min={minDay}
            max={today}
            value={day}
            disabled={saving}
            onChange={(e) => {
              setDay(e.target.value);
              setError(null);
            }}
          />
          <p className="ll-field-hint">Up to the last 90 days. Future dates aren&apos;t allowed.</p>
        </div>

        <div className="ll-field">
          <label htmlFor="ll-de-revenue">Revenue (₹)</label>
          <input
            id="ll-de-revenue"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={fields.revenue}
            disabled={saving}
            onChange={(e) => setFields((f) => ({ ...f, revenue: e.target.value }))}
          />
        </div>

        <div className="ll-field">
          <label htmlFor="ll-de-orders">Orders</label>
          <input
            id="ll-de-orders"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="0"
            value={fields.orders}
            disabled={saving}
            onChange={(e) => setFields((f) => ({ ...f, orders: e.target.value }))}
          />
        </div>

        <div className="ll-field">
          <label htmlFor="ll-de-new">First-time customers (optional)</label>
          <input
            id="ll-de-new"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="Leave blank if unknown"
            value={fields.newCustomers}
            disabled={saving}
            onChange={(e) => setFields((f) => ({ ...f, newCustomers: e.target.value }))}
          />
          <p className="ll-field-hint">Leave blank if you didn&apos;t track this — blank means no data, not zero.</p>
        </div>

        <div className="ll-field">
          <label htmlFor="ll-de-spend">Marketing spend ₹ (optional)</label>
          <input
            id="ll-de-spend"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="Leave blank if untracked"
            value={fields.spend}
            disabled={saving}
            onChange={(e) => setFields((f) => ({ ...f, spend: e.target.value }))}
          />
          <p className="ll-field-hint">
            Enter 0.00 only if you spent nothing. Leave blank if spend wasn&apos;t tracked — blank is
            &ldquo;unknown&rdquo;, not zero.
          </p>
        </div>

        {error && (
          <p className="ll-dialog-error" role="alert">
            {error}
          </p>
        )}

        <div className="ll-dialog-actions">
          <button type="button" className="ll-btn ll-btn-ghost" onClick={handleCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="ll-btn ll-btn-primary" disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Log day"}
          </button>
        </div>

        <p className="ll-dialog-status" aria-live="polite">
          {status ?? ""}
        </p>
      </form>
    </dialog>
  );
}
