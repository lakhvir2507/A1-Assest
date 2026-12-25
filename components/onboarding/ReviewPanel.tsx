"use client";

import {
  formatPaise,
  rupeesToPaise,
  type ClientProduct,
} from "@/lib/business/profile";
import type { Step1State } from "./StepBusiness";
import type { Step3State } from "./StepGrowth";

interface ReviewPanelProps {
  step1: Step1State;
  products: ClientProduct[];
  step3: Step3State;
  onEdit: (step: 1 | 2 | 3) => void;
  onFinish: () => void;
  finishing: boolean;
  error: string | null;
  isEditMode: boolean;
}

function Row({
  label,
  value,
  onEdit,
  editLabel,
}: {
  label: string;
  value: React.ReactNode;
  onEdit: () => void;
  editLabel: string;
}) {
  return (
    <div className="ob-review-row">
      <dt>
        <span className="ob-review-label">{label}</span>
        <button
          type="button"
          className="ob-quiet-btn"
          onClick={onEdit}
          aria-label={`Edit ${editLabel}`}
        >
          Edit
        </button>
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function ReviewPanel({
  step1,
  products,
  step3,
  onEdit,
  onFinish,
  finishing,
  error,
  isEditMode,
}: ReviewPanelProps) {
  const featured =
    products.find((p) => p.featured) ?? products[0] ?? null;

  const place = [step1.neighborhood.trim(), step1.city.trim()]
    .filter(Boolean)
    .join(", ");

  const category =
    step1.category === "Other" && step1.custom_category.trim()
      ? step1.custom_category.trim()
      : step1.category || "Not set";

  return (
    <div className="ob-fields">
      {error && (
        <div className="ob-alert" role="alert">
          {error}
        </div>
      )}

      <p className="ob-hint">
        Check everything below. Use Edit to fix any step — your answers stay
        exactly as you left them.
      </p>

      <dl className="ob-review-list">
        <Row
          label="Business"
          editLabel="business details"
          onEdit={() => onEdit(1)}
          value={
            <>
              {step1.business_name.trim() || "Not set"}
              <span className="ob-review-meta">
                {category}
                {place ? ` · ${place}` : ""}
              </span>
            </>
          }
        />

        <Row
          label="Products"
          editLabel="products and prices"
          onEdit={() => onEdit(2)}
          value={
            products.length === 0 ? (
              "No products yet"
            ) : (
              <ul className="ob-review-products">
                {products.map((p) => {
                  const pricePaise = rupeesToPaise(p.price);
                  const costPaise = p.costKnown ? rupeesToPaise(p.cost) : null;
                  const contributionPaise =
                    pricePaise !== null && costPaise !== null
                      ? pricePaise - costPaise
                      : null;

                  return (
                    <li key={p.id}>
                      <span>
                        {p.name.trim() || "Unnamed item"}
                        {p.featured && (
                          <span className="ob-featured-tag">Featured</span>
                        )}
                      </span>
                      <span className="ob-review-price">
                        {pricePaise !== null ? formatPaise(pricePaise) : "—"}
                        {costPaise !== null && (
                          <>
                            {" "}
                            · cost {formatPaise(costPaise)}
                            {contributionPaise !== null && (
                              <>
                                {" "}
                                ·{" "}
                                {contributionPaise > 0
                                  ? `${formatPaise(contributionPaise)} per sale`
                                  : "no profit per sale"}
                              </>
                            )}
                          </>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )
          }
        />

        <Row
          label="Goal"
          editLabel="growth preferences"
          onEdit={() => onEdit(3)}
          value={
            <>
              {step3.goal || "Not set"}
              <span className="ob-review-meta">
                {[
                  step3.audience === "Other" && step3.custom_audience.trim()
                    ? step3.custom_audience.trim()
                    : step3.audience,
                  step3.channels.length > 0 ? step3.channels.join(", ") : null,
                  step3.language,
                  step3.tone,
                  step3.budgetKnown
                    ? `Budget ${step3.budget.trim() ? `₹${step3.budget.trim()}` : "₹0"}/mo`
                    : "Budget unknown",
                  step3.closed_weekdays.length > 0
                    ? `Closed: ${step3.closed_weekdays.join(", ")}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </>
          }
        />
      </dl>

      <button
        type="button"
        className="ob-continue-btn"
        onClick={onFinish}
        disabled={finishing}
        aria-busy={finishing}
      >
        {finishing
          ? "Saving…"
          : isEditMode
            ? "Save changes"
            : "Create my workspace →"}
      </button>
      <p className="ob-hint">
        {isEditMode
          ? "Your current profile stays live until this save succeeds."
          : "This saves your profile and opens your workspace."}
      </p>
    </div>
  );
}
