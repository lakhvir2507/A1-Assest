"use client";

export interface Step1State {
  business_name: string;
  category: string;
  custom_category: string;
  city: string;
  neighborhood: string;
  phone: string;
  public_address: string;
  timezone: string;
}

interface StepBusinessProps {
  state: Step1State;
  onChange: (patch: Partial<Step1State>) => void;
  fieldErrors: Record<string, string>;
  ownerName: string;
}

const CATEGORIES = [
  "Café",
  "Restaurant",
  "Bakery",
  "Salon",
  "Retail",
  "Services",
  "Other",
];

export default function StepBusiness({
  state,
  onChange,
  fieldErrors,
  ownerName,
}: StepBusinessProps) {
  const err = (k: string) =>
    fieldErrors[k] ? (
      <p className="ob-field-error" id={`err-${k}`}>
        {fieldErrors[k]}
      </p>
    ) : null;

  const invalid = (k: string) => (fieldErrors[k] ? true : undefined);

  return (
    <div className="ob-fields">
      <p className="ob-hint">
        Signed in as <strong>{ownerName}</strong>. Your neighborhood and
        category shape the campaign ideas we&apos;ll suggest later — the more
        local the detail, the better the fit.
      </p>

      <div className="ob-field">
        <label htmlFor="ob-name">Business name</label>
        <input
          id="ob-name"
          className="ob-input"
          value={state.business_name}
          onChange={(e) => onChange({ business_name: e.target.value })}
          placeholder="e.g. The Corner Cup"
          aria-invalid={invalid("business_name")}
          aria-describedby={fieldErrors.business_name ? "err-business_name" : undefined}
        />
        {err("business_name")}
      </div>

      <div className="ob-field">
        <label htmlFor="ob-category">Category</label>
        <select
          id="ob-category"
          className="ob-input"
          value={state.category}
          onChange={(e) => onChange({ category: e.target.value })}
          aria-invalid={invalid("category")}
          aria-describedby={fieldErrors.category ? "err-category" : undefined}
        >
          <option value="">Choose a category</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {err("category")}
      </div>

      {state.category === "Other" && (
        <div className="ob-field">
          <label htmlFor="ob-custom-category">Describe your business type</label>
          <input
            id="ob-custom-category"
            className="ob-input"
            value={state.custom_category}
            onChange={(e) => onChange({ custom_category: e.target.value })}
            aria-invalid={invalid("custom_category")}
            aria-describedby={
              fieldErrors.custom_category ? "err-custom_category" : undefined
            }
          />
          {err("custom_category")}
        </div>
      )}

      <div className="ob-field-row">
        <div className="ob-field">
          <label htmlFor="ob-city">City</label>
          <input
            id="ob-city"
            className="ob-input"
            value={state.city}
            onChange={(e) => onChange({ city: e.target.value })}
            placeholder="e.g. Amritsar"
            aria-invalid={invalid("city")}
            aria-describedby={fieldErrors.city ? "err-city" : undefined}
          />
          {err("city")}
        </div>
        <div className="ob-field">
          <label htmlFor="ob-neighborhood">Neighborhood / area</label>
          <input
            id="ob-neighborhood"
            className="ob-input"
            value={state.neighborhood}
            onChange={(e) => onChange({ neighborhood: e.target.value })}
            placeholder="e.g. Ranjit Avenue"
            aria-invalid={invalid("neighborhood")}
            aria-describedby={fieldErrors.neighborhood ? "err-neighborhood" : undefined}
          />
          {err("neighborhood")}
        </div>
      </div>

      <div className="ob-field">
        <label htmlFor="ob-phone">Business phone (optional)</label>
        <input
          id="ob-phone"
          className="ob-input"
          type="tel"
          value={state.phone}
          onChange={(e) => onChange({ phone: e.target.value })}
          placeholder="+91 98765 43210"
          aria-invalid={invalid("phone")}
          aria-describedby={fieldErrors.phone ? "err-phone" : undefined}
        />
        {err("phone")}
      </div>

      <div className="ob-field">
        <label htmlFor="ob-address">Public address (optional)</label>
        <input
          id="ob-address"
          className="ob-input"
          value={state.public_address}
          onChange={(e) => onChange({ public_address: e.target.value })}
          placeholder="Street address customers can find"
        />
      </div>

      <div className="ob-field-row">
        <div className="ob-field">
          <label htmlFor="ob-currency">Currency</label>
          <input id="ob-currency" className="ob-input" value="INR (₹)" readOnly />
        </div>
        <div className="ob-field">
          <label htmlFor="ob-timezone">Time zone</label>
          <input
            id="ob-timezone"
            className="ob-input"
            value={state.timezone}
            onChange={(e) => onChange({ timezone: e.target.value })}
          />
        </div>
      </div>
      <p className="ob-hint">
        This workspace defaults to India, INR and Asia/Kolkata. You can edit the
        time zone above. We never request GPS access.
      </p>
    </div>
  );
}
