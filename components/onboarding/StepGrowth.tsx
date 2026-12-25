"use client";

import {
  GOALS,
  AUDIENCES,
  CHANNELS,
  LANGUAGES,
  TONES,
  WEEKDAYS,
} from "@/lib/business/profile";

export interface Step3State {
  goal: string;
  audience: string;
  custom_audience: string;
  channels: string[];
  language: string;
  tone: string;
  budgetKnown: boolean;
  budget: string;
  closed_weekdays: string[];
}

interface StepGrowthProps {
  state: Step3State;
  onChange: (patch: Partial<Step3State>) => void;
  fieldErrors: Record<string, string>;
}

export default function StepGrowth({
  state,
  onChange,
  fieldErrors,
}: StepGrowthProps) {
  const err = (k: string, id?: string) =>
    fieldErrors[k] ? (
      <p className="ob-field-error" id={id}>
        {fieldErrors[k]}
      </p>
    ) : null;

  function toggle(list: string[], value: string): string[] {
    return list.includes(value)
      ? list.filter((v) => v !== value)
      : [...list, value];
  }

  return (
    <div className="ob-fields">
      <div className="ob-field">
        <span className="ob-group-label">Primary goal</span>
        <div className="ob-options" role="radiogroup" aria-label="Primary goal">
          {GOALS.map((g) => (
            <label key={g} className="ob-option">
              <input
                type="radio"
                name="ob-goal"
                checked={state.goal === g}
                onChange={() => onChange({ goal: g })}
              />
              <span>{g}</span>
            </label>
          ))}
        </div>
        {err("goal", "err-goal")}
      </div>

      <div className="ob-field">
        <label htmlFor="ob-audience">Target audience</label>
        <select
          id="ob-audience"
          className="ob-input"
          value={state.audience}
          onChange={(e) => onChange({ audience: e.target.value })}
          aria-invalid={fieldErrors.audience ? true : undefined}
          aria-describedby={fieldErrors.audience ? "err-audience" : undefined}
        >
          <option value="">Choose an audience</option>
          {AUDIENCES.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        {err("audience", "err-audience")}
      </div>

      {state.audience === "Other" && (
        <div className="ob-field">
          <label htmlFor="ob-custom-audience">Describe your audience</label>
          <input
            id="ob-custom-audience"
            className="ob-input"
            value={state.custom_audience}
            onChange={(e) => onChange({ custom_audience: e.target.value })}
            aria-invalid={fieldErrors.custom_audience ? true : undefined}
            aria-describedby={
              fieldErrors.custom_audience ? "err-custom_audience" : undefined
            }
          />
          {err("custom_audience", "err-custom_audience")}
        </div>
      )}

      <div className="ob-field">
        <span className="ob-group-label">Preferred channels</span>
        <div className="ob-options ob-options-wrap">
          {CHANNELS.map((c) => (
            <label key={c} className="ob-option">
              <input
                type="checkbox"
                checked={state.channels.includes(c)}
                onChange={() => onChange({ channels: toggle(state.channels, c) })}
              />
              <span>{c}</span>
            </label>
          ))}
        </div>
        {err("channels", "err-channels")}
        <p className="ob-hint">
          Preferences only — no accounts are connected yet.
        </p>
      </div>

      <div className="ob-field-row">
        <div className="ob-field">
          <label htmlFor="ob-language">Language</label>
          <select
            id="ob-language"
            className="ob-input"
            value={state.language}
            onChange={(e) => onChange({ language: e.target.value })}
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="ob-field">
          <label htmlFor="ob-tone">Tone</label>
          <select
            id="ob-tone"
            className="ob-input"
            value={state.tone}
            onChange={(e) => onChange({ tone: e.target.value })}
          >
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="ob-field">
        <label className="ob-check ob-check-standalone">
          <input
            type="checkbox"
            checked={state.budgetKnown}
            onChange={(e) =>
              onChange({ budgetKnown: e.target.checked, budget: e.target.checked ? state.budget : "" })
            }
          />
          I know my monthly marketing budget
        </label>
        {state.budgetKnown && (
          <>
            <label htmlFor="ob-budget">Monthly marketing budget (₹)</label>
            <input
              id="ob-budget"
              className="ob-input"
              inputMode="decimal"
              value={state.budget}
              onChange={(e) => onChange({ budget: e.target.value })}
              placeholder="₹0 is fine"
              aria-invalid={fieldErrors.budget ? true : undefined}
              aria-describedby={fieldErrors.budget ? "err-budget" : undefined}
            />
            {err("budget", "err-budget")}
          </>
        )}
        <p className="ob-hint">
          ₹0 (no budget) and “unknown” are saved as different choices.
        </p>
      </div>

      <div className="ob-field">
        <span className="ob-group-label">Regular closed weekdays (optional)</span>
        <div className="ob-options ob-options-wrap">
          {WEEKDAYS.map((d) => (
            <label key={d} className="ob-option">
              <input
                type="checkbox"
                checked={state.closed_weekdays.includes(d)}
                onChange={() =>
                  onChange({ closed_weekdays: toggle(state.closed_weekdays, d) })
                }
              />
              <span>{d}</span>
            </label>
          ))}
        </div>
        <p className="ob-hint">Leave all unchecked if you open every day.</p>
      </div>
    </div>
  );
}
