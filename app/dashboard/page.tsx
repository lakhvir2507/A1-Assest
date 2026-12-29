import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getVerifiedUser, createClient } from "@/lib/supabase/server";
import { getBusinessRow } from "@/lib/business/service";
import SignOutButton from "@/components/SignOutButton";
import Analytics, { type Metric } from "@/components/dashboard/Analytics";
import Growth from "@/components/dashboard/Growth";
import {OwnerBrand} from "@/components/dashboard/BrandKit";
import Toolkit from "@/components/dashboard/Toolkit";
import "@fontsource-variable/inter/index.css"
import "../dashboard/dashboard.css"
import "../dashboard/polish.css"
import "../workspace/work.css"
import "../dashboard/desk.css"
import {Desk} from "@/components/dashboard/Desk"
import Agency from "../workspace/Agency"
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview — LocalLift AI",
};

export default async function DashboardPage() {
  const user = await getVerifiedUser();
  if (!user) {
    redirect("/login");
  }

  // Profile fetch: a DB failure must NOT send the owner back into onboarding.
  let row = null;
  let unavailable = false;
  let connectionFailed = false;
  try {
    row = await getBusinessRow();
  } catch {
    connectionFailed = true;
  }

  if (connectionFailed) {
    return (
      <div className="ll-shell">
        <main className="ll-main">
          <div className="ll-banner ll-banner-warn" role="alert">
            <p>
              We couldn&apos;t reach your dashboard right now. Your data is safe — please check your
              connection and try again in a moment.
            </p>
          </div>
          <SignOutButton />
        </main>
      </div>
    );
  }

  if (!row || !row.onboarding_completed) {
    redirect("/onboarding");
  }

  const rawName = user.user_metadata?.full_name;
  const ownerName =
    typeof rawName === "string" && rawName.trim().length > 0 ? rawName.trim() : "Business Owner";

  // Today in India time as YYYY-MM-DD (sv-SE gives ISO-style dates).
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const minDay = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() - 89 * 86400000));

  let rows: Metric[] = [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("daily_metrics")
      .select("day,orders,revenue_paise,new_customers,spend_paise,revision")
      .eq("owner_id", user.id)
      .gte("day", minDay)
      .lte("day", today)
      .order("day", { ascending: false });
    if (error) {
      unavailable = true;
    } else {
      rows = (data ?? []) as Metric[];
    }
  } catch {
    unavailable = true;
  }

  const city=row.city?.trim()||""
  return <OwnerBrand owner={user.id}>
   <Desk owner={ownerName} city={city} name={row.business_name||"My business"}
    growth={<Growth business={row} rows={rows} today={today} unavailable={unavailable} aiEnabled={Boolean(process.env.CLOUDFLARE_ACCOUNT_ID?.trim()&&process.env.CLOUDFLARE_API_TOKEN?.trim())}/>}
    analytics={<Analytics business={row} rows={rows} today={today} unavailable={unavailable}/>}
    tools={<Toolkit rows={rows} owner={user.id} name={row.business_name||"Your business"} city={city} products={row.products??[]} today={today}/>}
    workspace={<Agency user={user} business={row}/>}
    />
  </OwnerBrand>
}

