"use server";

import { parseSales } from "@/lib/salesCsv";
import { revalidatePath } from "next/cache";
import { createClient, getVerifiedUser } from "@/lib/supabase/server";
import { getBusinessRow } from "@/lib/business/service";

const MAX_PAISE = 99999999999;
const MAX_ORDERS = 1000000;
const MAX_AGE_DAYS = 90;

function todayIndia(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function minDayIndia(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() - (MAX_AGE_DAYS - 1) * 86400000));
}

function parseRupees(value: string): { ok: true; paise: number } | { ok: false } {
  const t = value.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return { ok: false };
  const paise = Math.round(parseFloat(t) * 100);
  if (!Number.isSafeInteger(paise) || paise > MAX_PAISE) return { ok: false };
  return { ok: true, paise };
}

function parseCount(value: string, max: number): { ok: true; count: number } | { ok: false } {
  const t = value.trim();
  if (!/^\d{1,7}$/.test(t)) return { ok: false };
  const n = parseInt(t, 10);
  if (n > max) return { ok: false };
  return { ok: true, count: n };
}

function isStaleError(msg: string): boolean {
  return msg.includes("23505") || msg.includes("duplicate key");
}

export async function saveDay(input: {
  day: string;
  revenue: string;
  orders: string;
  newCustomers: string;
  spend: string;
  revision: number;
}): Promise<{ ok: boolean; error?: string }> {
  const user = await getVerifiedUser();
  if (!user) return { ok: false, error: "Please sign in again to continue." };

  const business = await getBusinessRow();
  if (!business?.onboarding_completed) {
    return { ok: false, error: "Complete your business profile before saving metrics." };
  }

  // Input type validation.
  if (
    typeof input?.day !== "string" ||
    typeof input?.revenue !== "string" ||
    typeof input?.orders !== "string" ||
    typeof input?.newCustomers !== "string" ||
    typeof input?.spend !== "string" ||
    typeof input?.revision !== "number"
  ) {
    return { ok: false, error: "Invalid input. Please reload the page and try again." };
  }

  // Date: strict ISO calendar date within the last 90 days, India time.
  const day = input.day.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return { ok: false, error: "Enter the date as YYYY-MM-DD." };
  }
  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
    return { ok: false, error: "That date doesn't exist. Check the calendar and try again." };
  }
  if (day > todayIndia()) {
    return { ok: false, error: "You can't save metrics for a future date." };
  }
  if (day < minDayIndia()) {
    return { ok: false, error: "You can only edit the last 90 days." };
  }

  const revenueResult = parseRupees(input.revenue);
  if (!revenueResult.ok) {
    return {
      ok: false,
      error: "Revenue must be a nonnegative amount with at most 9 digits and 2 decimals.",
    };
  }
  const revenuePaise = revenueResult.paise;

  const ordersResult = parseCount(input.orders, MAX_ORDERS);
  if (!ordersResult.ok) {
    return { ok: false, error: "Orders must be a whole number between 0 and 1,000,000." };
  }
  const orders = ordersResult.count;

  let newCustomers: number | null = null;
  if (input.newCustomers.trim() !== "") {
    const nc = parseCount(input.newCustomers, MAX_ORDERS);
    if (!nc.ok) {
      return { ok: false, error: "New customers must be a whole number, or left blank." };
    }
    if (nc.count > orders) {
      return { ok: false, error: "New customers can't be more than orders." };
    }
    newCustomers = nc.count;
  }

  if (revenuePaise > 0 && orders < 1) {
    return {
      ok: false,
      error: "Revenue above zero needs at least 1 order. Adjust revenue or orders.",
    };
  }

  let spendPaise: number | null = null;
  if (input.spend.trim() !== "") {
    const sp = parseRupees(input.spend);
    if (!sp.ok) {
      return {
        ok: false,
        error: "Ad spend must be a nonnegative amount with at most 9 digits and 2 decimals, or left blank.",
      };
    }
    spendPaise = sp.paise;
  }

  if (!Number.isInteger(input.revision) || input.revision < 0) {
    return { ok: false, error: "This page is out of date. Reload to get the latest version." };
  }

  const owner_id = user.id; // derived ONLY from the verified user
  const supabase = await createClient();

  try {
    if (input.revision === 0) {
      const { data, error } = await supabase
        .from("daily_metrics")
        .insert({
          owner_id,
          day,
          revenue_paise: revenuePaise,
          orders,
          new_customers: newCustomers,
          spend_paise: spendPaise,
          revision: 1,
        })
        .select("revision")
        .maybeSingle();

      if (error) {
        if (isStaleError(error.message)) {
          return {
            ok: false,
            error: "This day already has saved metrics. Edit the existing entry instead.",
          };
        }
        return { ok: false, error: "We couldn't save this day's metrics. Please try again." };
      }
      if (!data) {
        return {
          ok: false,
          error: "This day was updated in another tab. Reload the page and try again.",
        };
      }
    } else {
      const { data, error } = await supabase
        .from("daily_metrics")
        .update({
          revenue_paise: revenuePaise,
          orders,
          new_customers: newCustomers,
          spend_paise: spendPaise,
          revision: input.revision + 1,
        })
        .eq("owner_id", owner_id)
        .eq("day", day)
        .eq("revision", input.revision)
        .select("revision")
        .maybeSingle();

      if (error) {
        if (isStaleError(error.message)) {
          return {
            ok: false,
            error: "This day was updated in another tab. Reload the page and try again.",
          };
        }
        return { ok: false, error: "We couldn't save this day's metrics. Please try again." };
      }
      if (!data) {
        return {
          ok: false,
          error: "This day was updated in another tab. Reload the page and try again.",
        };
      }
    }
  } catch {
    return {
      ok: false,
      error: "Unable to connect. Please check your internet connection and try again.",
    };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}

export async function importSales(csv:string) {
  const user = await getVerifiedUser();
  if (!user || !(await getBusinessRow())?.onboarding_completed) throw Error("Sign in to your business first.");
  const rows = parseSales(csv,todayIndia());
  const db = await createClient();
  // One atomic insert. The owner/date primary key also protects against concurrent imports.
  const {error} = await db.from("daily_metrics").insert(rows.map(row=>({...row,owner_id:user.id})));
  if (error) return error.code==="23505" ? "A date is already logged. Refresh and check the file." : "Import failed. Check the file and try again.";
  revalidatePath("/dashboard");
  return null;
}
