"use client";

import { formatPaise, type ClientProduct } from "@/lib/business/profile";

interface StepProductsProps {
  products: ClientProduct[];
  onChange: (products: ClientProduct[]) => void;
  fieldErrors: Record<string, string>;
}

function newProductId(): string {
  return `p${Math.random().toString(36).slice(2, 10)}`;
}

function ContributionBox({ price, cost }: { price: string; cost: string }) {
  const priceN = Number(price);
  const costN = Number(cost);
  if (!Number.isFinite(priceN) || !Number.isFinite(costN)) return null;

  const contribution = priceN - costN;
  const margin = priceN > 0 ? (contribution / priceN) * 100 : 0;

  if (contribution <= 0) {
    return (
      <div className="ob-contribution ob-contribution-warning" role="status">
        With a unit cost of {formatPaise(Math.round(costN * 100))}, this item
        {contribution === 0
          ? " makes no profit per sale"
          : ` loses ${formatPaise(Math.abs(Math.round(contribution * 100)))} per sale`}
        . We&apos;ll never suggest discounting it — consider reviewing the cost
        or price.
      </div>
    );
  }

  return (
    <div className="ob-contribution" role="status">
      Contribution per sale:{" "}
      <strong>{formatPaise(Math.round(contribution * 100))}</strong> (
      {margin.toFixed(0)}% margin, before overheads like rent and salaries).
    </div>
  );
}

export default function StepProducts({
  products,
  onChange,
  fieldErrors,
}: StepProductsProps) {
  function update(id: string, patch: Partial<ClientProduct>) {
    onChange(
      products.map((p) => {
        if (p.id !== id) return patch.featured ? { ...p, featured: false } : p;
        return { ...p, ...patch };
      })
    );
  }

  function add() {
    if (products.length >= 10) return;
    onChange([
      ...products,
      {
        id: newProductId(),
        name: "",
        price: "",
        cost: "",
        costKnown: false,
        featured: false,
      },
    ]);
  }

  function remove(id: string) {
    const next = products.filter((p) => p.id !== id);
    if (next.length > 0 && !next.some((p) => p.featured)) next[0].featured = true;
    onChange(next);
  }

  return (
    <div className="ob-fields">
      {products.length === 0 && (
        <div className="ob-empty">
          No products yet. Add your first item below — you can change these any
          time.
        </div>
      )}

      {products.map((p, i) => (
        <fieldset key={p.id} className="ob-product">
          <legend>
            Item {i + 1}
            {p.featured && <span className="ob-featured-tag">Featured</span>}
          </legend>

          <div className="ob-field">
            <label htmlFor={`p-name-${p.id}`}>Name</label>
            <input
              id={`p-name-${p.id}`}
              className="ob-input"
              value={p.name}
              onChange={(e) => update(p.id, { name: e.target.value })}
              placeholder="e.g. Cappuccino"
              aria-invalid={fieldErrors[`product_${i}_name`] ? true : undefined}
            />
            {fieldErrors[`product_${i}_name`] && (
              <p className="ob-field-error">{fieldErrors[`product_${i}_name`]}</p>
            )}
          </div>

          <div className="ob-field-row">
            <div className="ob-field">
              <label htmlFor={`p-price-${p.id}`}>Selling price (₹)</label>
              <input
                id={`p-price-${p.id}`}
                className="ob-input"
                inputMode="decimal"
                value={p.price}
                onChange={(e) => update(p.id, { price: e.target.value })}
                placeholder="e.g. 200"
                aria-invalid={fieldErrors[`product_${i}_price`] ? true : undefined}
              />
              {fieldErrors[`product_${i}_price`] && (
                <p className="ob-field-error">{fieldErrors[`product_${i}_price`]}</p>
              )}
            </div>
            <div className="ob-field">
              <label htmlFor={`p-cost-${p.id}`}>Unit cost (₹, optional)</label>
              <input
                id={`p-cost-${p.id}`}
                className="ob-input"
                inputMode="decimal"
                value={p.costKnown ? p.cost : ""}
                disabled={!p.costKnown}
                onChange={(e) => update(p.id, { cost: e.target.value })}
                placeholder={p.costKnown ? "e.g. 120" : "Unknown"}
                aria-invalid={fieldErrors[`product_${i}_cost`] ? true : undefined}
              />
              {fieldErrors[`product_${i}_cost`] && (
                <p className="ob-field-error">{fieldErrors[`product_${i}_cost`]}</p>
              )}
            </div>
          </div>

          <div className="ob-product-controls">
            <label className="ob-check">
              <input
                type="checkbox"
                checked={p.costKnown}
                onChange={(e) => update(p.id, { costKnown: e.target.checked })}
              />
              I know the unit cost
            </label>
            <label className="ob-check">
              <input
                type="radio"
                name="featured-product"
                checked={p.featured}
                onChange={() => update(p.id, { featured: true })}
              />
              Feature this item
            </label>
            {products.length > 1 && (
              <button
                type="button"
                className="ob-quiet-btn"
                onClick={() => remove(p.id)}
              >
                Remove
              </button>
            )}
          </div>

          {p.featured && p.costKnown && p.price !== "" && p.cost !== "" && (
            <ContributionBox price={p.price} cost={p.cost} />
          )}
        </fieldset>
      ))}

      {products.length < 10 && (
        <button type="button" className="ob-quiet-btn" onClick={add}>
          + Add another
        </button>
      )}
      {fieldErrors.products && (
        <p className="ob-field-error" role="alert">
          {fieldErrors.products}
        </p>
      )}
      <p className="ob-hint">
        Leave unit cost as “Unknown” if you&apos;re not sure — profit math stays
        hidden until you enter it. Prices use whole rupees or up to two decimals.
      </p>
    </div>
  );
}
