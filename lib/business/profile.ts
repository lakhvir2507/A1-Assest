// Shared types + server-side validation/normalization for the business profile.
// Money is integer paise. Unknown unit cost is null, never 0.

export const CATEGORIES = [
  "Café",
  "Restaurant",
  "Bakery",
  "Salon",
  "Retail",
  "Services",
  "Other",
] as const;

export const GOALS = [
  "fill quiet days",
  "attract first-time customers",
  "increase returning customers",
  "promote a product",
] as const;

export const AUDIENCES = [
  "Locals near me",
  "Families",
  "Students",
  "Office crowds",
  "Other",
] as const;

export const CHANNELS = [
  "WhatsApp",
  "Instagram",
  "Google Business Profile",
  "In-store",
] as const;

export const LANGUAGES = ["English", "Hindi", "Punjabi"] as const;

export const TONES = ["Friendly", "Warm", "Playful", "Straightforward"] as const;

export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export interface StoredProduct {
  id: string;
  name: string;
  pricePaise: number;
  unitCostPaise: number | null;
}

export interface BusinessRow {
  owner_id: string;
  business_name: string | null;
  category: string | null;
  custom_category: string | null;
  city: string | null;
  neighborhood: string | null;
  phone: string | null;
  public_address: string | null;
  country_code: string;
  currency: string;
  timezone: string;
  products: StoredProduct[];
  featured_product_id: string | null;
  goal: string | null;
  audience: string | null;
  custom_audience: string | null;
  channels: string[];
  language: string | null;
  tone: string | null;
  monthly_budget_paise: number | null;
  budget_known: boolean;
  closed_weekdays: string[];
  completed_step: number;
  onboarding_completed: boolean;
  revision: number;
}

export type BusinessPatch = Partial<Omit<BusinessRow, "owner_id" | "revision">>;

export interface StepResult {
  ok: boolean;
  patch?: BusinessPatch;
  fieldErrors?: Record<string, string>;
}

const MONEY_RE = /^\d{1,9}(\.\d{1,2})?$/;
const PHONE_RE = /^\+?[0-9][0-9\s\-]{6,19}$/;

export function rupeesToPaise(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/^₹\s*/, "");
  if (!MONEY_RE.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function validateStep1(payload: unknown): StepResult {
  const p = (payload ?? {}) as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const business_name = str(p.business_name, 80);
  const category = str(p.category, 40);
  const custom_category = str(p.custom_category, 60);
  const city = str(p.city, 80);
  const neighborhood = str(p.neighborhood, 80);
  const phone = str(p.phone, 24);
  const public_address = str(p.public_address, 200);
  const timezone = str(p.timezone, 60) || "Asia/Kolkata";

  if (business_name.length < 2) {
    fieldErrors.business_name = "Enter your business name (at least 2 characters).";
  }
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    fieldErrors.category = "Choose a category.";
  }
  if (category === "Other" && custom_category.length < 2) {
    fieldErrors.custom_category = "Describe your business type.";
  }
  if (city.length < 2) {
    fieldErrors.city = "Enter your city.";
  }
  if (neighborhood.length < 2) {
    fieldErrors.neighborhood = "Enter your neighborhood or area.";
  }
  if (phone && !PHONE_RE.test(phone)) {
    fieldErrors.phone =
      "Enter a valid phone number with country code, or leave it blank.";
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  return {
    ok: true,
    patch: {
      business_name,
      category,
      custom_category: category === "Other" ? custom_category : null,
      city,
      neighborhood,
      phone: phone || null,
      public_address: public_address || null,
      country_code: "IN",
      currency: "INR",
      timezone,
    },
  };
}

export interface ClientProduct {
  id: string;
  name: string;
  price: string;
  cost: string;
  costKnown: boolean;
  featured: boolean;
}

function parseStoredProducts(raw: unknown): {
  products: StoredProduct[] | null;
  error?: string;
} {
  if (!Array.isArray(raw)) return { products: null, error: "Products must be a list." };
  if (raw.length < 1 || raw.length > 10) {
    return {
      products: null,
      error: "Add between 1 and 10 products or services.",
    };
  }

  const products: StoredProduct[] = [];
  for (let i = 0; i < raw.length; i++) {
    const it = (raw[i] ?? {}) as Record<string, unknown>;
    const name = str(it.name, 80);
    const id = typeof it.id === "string" && it.id.length > 0 ? it.id.slice(0, 40) : null;
    const pricePaise =
      typeof it.pricePaise === "number" && Number.isFinite(it.pricePaise)
        ? Math.floor(it.pricePaise)
        : null;
    const costPaise =
      it.unitCostPaise === null
        ? null
        : typeof it.unitCostPaise === "number" && Number.isFinite(it.unitCostPaise)
          ? Math.floor(it.unitCostPaise)
          : undefined;

    if (!id || name.length < 2 || pricePaise === null || pricePaise <= 0) {
      return { products: null, error: `Product ${i + 1} has invalid data.` };
    }
    if (costPaise === undefined || (costPaise !== null && costPaise < 0)) {
      return { products: null, error: `Product ${i + 1} has an invalid unit cost.` };
    }

    products.push({ id, name, pricePaise, unitCostPaise: costPaise });
  }

  const ids = new Set(products.map((p) => p.id));
  if (ids.size !== products.length) {
    return { products: null, error: "Duplicate product IDs are not allowed." };
  }

  return { products };
}

export function validateStep2(payload: unknown): StepResult {
  const p = (payload ?? {}) as Record<string, unknown>;

  // Accept both client-shaped products ({price, cost, costKnown}) and
  // already-stored shapes ({pricePaise, unitCostPaise}).
  let products: StoredProduct[] | null = null;
  let error: string | undefined;

  if (Array.isArray(p.products) && p.products.length > 0) {
    const first = (p.products[0] ?? {}) as Record<string, unknown>;
    if ("pricePaise" in first || "unitCostPaise" in first) {
      const parsed = parseStoredProducts(p.products);
      products = parsed.products;
      error = parsed.error;
    }
  }

  if (!products) {
    const fieldErrors: Record<string, string> = {};
    const raw = Array.isArray(p.products) ? p.products : [];
    if (raw.length < 1 || raw.length > 10) {
      return {
        ok: false,
        fieldErrors: { products: "Add between 1 and 10 products or services." },
      };
    }

    products = [];
    for (let index = 0; index < raw.length; index++) {
      const it = (raw[index] ?? {}) as Record<string, unknown>;
      const name = str(it.name, 80);
      const pricePaise = rupeesToPaise(it.price);
      const costKnown = it.costKnown === true;
      const costPaise = costKnown ? rupeesToPaise(it.cost) : null;

      if (name.length < 2) {
        fieldErrors[`product_${index}_name`] = "Enter the item name.";
      }
      if (pricePaise === null || pricePaise <= 0) {
        fieldErrors[`product_${index}_price`] =
          "Enter a selling price greater than ₹0 (up to two decimals).";
      }
      if (costKnown && (costPaise === null || costPaise < 0)) {
        fieldErrors[`product_${index}_cost`] =
          "Enter a unit cost of ₹0 or more, or switch cost to unknown.";
      }

      products.push({
        id:
          typeof it.id === "string" && it.id.length > 0
            ? it.id.slice(0, 40)
            : `p${index}-${Date.now()}`,
        name,
        pricePaise: pricePaise ?? 0,
        unitCostPaise: costKnown ? costPaise : null,
      });
    }

    if (Object.keys(fieldErrors).length > 0) {
      return { ok: false, fieldErrors };
    }
    void error;
  }

  let featured = str(p.featured_product_id, 40);
  if (!products!.some((pr) => pr.id === featured)) {
    featured = products![0]?.id ?? null;
  }

  return {
    ok: true,
    patch: {
      products: products!,
      featured_product_id: featured,
    },
  };
}

export function validateStep3(payload: unknown): StepResult {
  const p = (payload ?? {}) as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const goal = str(p.goal, 60);
  const audience = str(p.audience, 40);
  const custom_audience = str(p.custom_audience, 80);
  const channels = Array.isArray(p.channels)
    ? p.channels.filter(
        (c): c is string =>
          typeof c === "string" && (CHANNELS as readonly string[]).includes(c)
      )
    : [];
  const language = str(p.language, 20);
  const tone = str(p.tone, 30);
  const budgetKnown = p.budgetKnown === true;
  const budgetPaise = budgetKnown ? rupeesToPaise(p.budget) : null;
  const closed = Array.isArray(p.closed_weekdays)
    ? p.closed_weekdays.filter(
        (d): d is string =>
          typeof d === "string" && (WEEKDAYS as readonly string[]).includes(d)
      )
    : [];

  if (!(GOALS as readonly string[]).includes(goal)) {
    fieldErrors.goal = "Choose one goal.";
  }
  if (!(AUDIENCES as readonly string[]).includes(audience)) {
    fieldErrors.audience = "Choose a target audience.";
  }
  if (audience === "Other" && custom_audience.length < 2) {
    fieldErrors.custom_audience = "Describe your audience.";
  }
  if (channels.length === 0) {
    fieldErrors.channels = "Choose at least one channel.";
  }
  if (!(LANGUAGES as readonly string[]).includes(language)) {
    fieldErrors.language = "Choose a language.";
  }
  if (!(TONES as readonly string[]).includes(tone)) {
    fieldErrors.tone = "Choose a tone.";
  }
  if (budgetKnown && (budgetPaise === null || budgetPaise < 0)) {
    fieldErrors.budget =
      "Enter a monthly budget of ₹0 or more, or set it to unknown.";
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  return {
    ok: true,
    patch: {
      goal,
      audience,
      custom_audience: audience === "Other" ? custom_audience : null,
      channels,
      language,
      tone,
      budget_known: budgetKnown,
      monthly_budget_paise: budgetKnown ? budgetPaise : null,
      closed_weekdays: closed,
    },
  };
}

/** Full revalidation before onboarding can be marked complete. */
export function validateComplete(row: BusinessRow): string | null {
  const s1 = validateStep1({
    business_name: row.business_name,
    category: row.category,
    custom_category: row.custom_category,
    city: row.city,
    neighborhood: row.neighborhood,
    phone: row.phone,
    public_address: row.public_address,
    timezone: row.timezone,
  });
  if (!s1.ok) {
    return "Step 1 is incomplete. Reopen step 1 and fill the required fields.";
  }

  const s2 = validateStep2({
    products: (row.products ?? []).map((pr) => ({
      id: pr.id,
      name: pr.name,
      pricePaise: pr.pricePaise,
      unitCostPaise: pr.unitCostPaise,
    })),
    featured_product_id: row.featured_product_id,
  });
  if (!s2.ok) return "Step 2 is incomplete. Check your products and prices.";

  // Featured product ID must match one of the stored products.
  if (
    !row.featured_product_id ||
    !(row.products ?? []).some((pr) => pr.id === row.featured_product_id)
  ) {
    return "Step 2 is incomplete. Re-select your featured product.";
  }

  const s3 = validateStep3({
    goal: row.goal,
    audience: row.audience,
    custom_audience: row.custom_audience,
    channels: row.channels,
    language: row.language,
    tone: row.tone,
    budgetKnown: row.budget_known,
    budget:
      row.monthly_budget_paise === null
        ? ""
        : (row.monthly_budget_paise / 100).toFixed(2),
    closed_weekdays: row.closed_weekdays,
  });
  if (!s3.ok) return "Step 3 is incomplete. Check your growth preferences.";

  return null;
}

export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees % 1 === 0 ? rupees.toFixed(0) : rupees.toFixed(2)}`;
}
