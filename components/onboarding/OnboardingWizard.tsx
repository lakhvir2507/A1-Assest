"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  saveBusinessStepAction,
  completeOnboardingAction,
} from "@/app/onboarding/actions";
import {
  validateStep1,
  validateStep2,
  type BusinessRow,
  type ClientProduct,
} from "@/lib/business/profile";
import StepBusiness, { type Step1State } from "./StepBusiness";
import StepProducts from "./StepProducts";
import StepGrowth, { type Step3State } from "./StepGrowth";
import ReviewPanel from "./ReviewPanel";
import BusinessPreview from "./BusinessPreview";

const NETWORK_ERROR =
  "Unable to connect. Please check your internet connection and try again.";
const FINISH_ERROR =
  "We couldn't save your profile. Nothing was lost — please try again.";

interface WizardProps {
  initialRow: BusinessRow | null;
  ownerName: string;
  editMode?: boolean;
  finishTo?: string;
}

function toStep1(row: BusinessRow | null): Step1State {
  return {
    business_name: row?.business_name ?? "",
    category: row?.category ?? "",
    custom_category: row?.custom_category ?? "",
    city: row?.city ?? "",
    neighborhood: row?.neighborhood ?? "",
    phone: row?.phone ?? "",
    public_address: row?.public_address ?? "",
    timezone: row?.timezone ?? "Asia/Kolkata",
  };
}

function toProducts(row: BusinessRow | null): ClientProduct[] {
  const list = row?.products ?? [];
  if (list.length === 0) {
    return [{ id: "p1", name: "", price: "", cost: "", costKnown: false, featured: true }];
  }
  return list.map((p, i) => ({
    id: p.id || `p${i + 1}`,
    name: p.name,
    price: (p.pricePaise / 100).toFixed(2),
    cost: p.unitCostPaise === null ? "" : (p.unitCostPaise / 100).toFixed(2),
    costKnown: p.unitCostPaise !== null,
    featured:
      row?.featured_product_id === p.id ||
      (i === 0 && !row?.featured_product_id),
  }));
}

function toStep3(row: BusinessRow | null): Step3State {
  return {
    goal: row?.goal ?? "",
    audience: row?.audience ?? "",
    custom_audience: row?.custom_audience ?? "",
    channels: row?.channels ?? [],
    language: row?.language ?? "English",
    tone: row?.tone ?? "Friendly",
    budgetKnown: row?.budget_known ?? false,
    budget:
      row?.monthly_budget_paise != null
        ? (row.monthly_budget_paise / 100).toFixed(2)
        : "",
    closed_weekdays: row?.closed_weekdays ?? [],
  };
}

export default function OnboardingWizard({
  initialRow,
  ownerName,
  editMode = false,
  finishTo = "/dashboard",
}: WizardProps) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Drafts resume at the next step after the last completed one;
  // edit mode starts at the review (step 3).
  const [step, setStep] = useState<1 | 2 | 3>(
    editMode
      ? 3
      : (Math.min(3, (initialRow?.completed_step || 0) + 1) as 1 | 2 | 3)
  );

  const [step1, setStep1] = useState<Step1State>(() => toStep1(initialRow));
  const [products, setProducts] = useState<ClientProduct[]>(() => toProducts(initialRow));
  const [step3, setStep3] = useState<Step3State>(() => toStep3(initialRow));

  const [revision, setRevision] = useState<number>(initialRow?.revision ?? 0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [stepDirection, setStepDirection] = useState<"fwd" | "back">("fwd");

  const busy = saveState === "saving" || finishing;

  useEffect(() => {
    headingRef.current?.focus();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [step]);

  // ---- Step 2 payload builder (shared by drafts and finish) ----
  function step2Payload() {
    return {
      products,
      featured_product_id:
        products.find((p) => p.featured)?.id ?? products[0]?.id,
    };
  }

  function step3Payload(): Step3State {
    return step3;
  }

  /**
   * Local-only validation for edit-mode Back/Continue between steps 1/2.
   * No server writes occur in edit mode until the atomic finish.
   */
  function validateLocally(): boolean {
    if (step === 1) {
      const r = validateStep1(step1);
      if (!r.ok) {
        setFieldErrors(r.fieldErrors ?? {});
        setSaveError("Fix the highlighted fields before continuing.");
        setSaveState("error");
        return false;
      }
      return true;
    }
    if (step === 2) {
      const r = validateStep2(step2Payload());
      if (!r.ok) {
        setFieldErrors(r.fieldErrors ?? {});
        setSaveError("Fix the highlighted fields before continuing.");
        setSaveState("error");
        return false;
      }
      return true;
    }
    return true;
  }

  /** Draft save (onboarding only — edit mode never writes partially). */
  async function saveDraft(): Promise<boolean> {
    if (editMode) return true; // no partial writes in edit mode
    if (busy) return false;
    setSaveState("saving");
    setSaveError(null);
    setFieldErrors({});

    const payload =
      step === 1
        ? step1
        : step === 2
          ? step2Payload()
          : step3Payload();

    try {
      const result = await saveBusinessStepAction({
        step,
        payload,
        revision,
      });

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setSaveError(
          result.error ??
            "We couldn't save your changes. Check the highlighted fields and try again."
        );
        setSaveState("error");
        return false;
      }

      if (result.row) setRevision(result.row.revision);
      setSaveState("saved");
      window.setTimeout(() => setSaveState("idle"), 1600);
      return true;
    } catch {
      setSaveError(NETWORK_ERROR);
      setSaveState("error");
      return false;
    }
  }

  function goNext() {
    setStepDirection("fwd");
    setStep((s) => Math.min(3, s + 1) as 1 | 2 | 3);
  }

  function goBack() {
    setStepDirection("back");
    setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3);
  }

  async function handleContinue() {
    if (busy) return;
    setFieldErrors({});
    setSaveError(null);
    setSaveState("idle");

    if (editMode) {
      // Edit mode: validate locally only; advance without any server write.
      if (!validateLocally()) return;
      goNext();
      return;
    }

    const ok = await saveDraft();
    if (!ok) return; // input preserved; user can retry
    goNext();
  }

  function handleBack() {
    if (busy) return;
    setFieldErrors({});
    setSaveError(null);
    setSaveState("idle");
    goBack();
  }

  async function handleSaveAndExit() {
    if (busy || editMode) return; // Save and exit is draft-only
    const ok = await saveDraft();
    if (!ok) return; // stay until saved or user gives up; input preserved
    router.push("/");
  }

  async function handleFinish() {
    if (finishing || busy) return;
    setFinishing(true);
    setFinishError(null);
    setFieldErrors({});
    setSaveError(null);

    try {
      const result = await completeOnboardingAction({
        step1,
        step2: step2Payload(),
        step3: step3Payload(),
        revision,
      });

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFinishError(
          result.conflict
            ? result.error ?? FINISH_ERROR
            : result.error ?? FINISH_ERROR
        );
        setFinishing(false);
        return;
      }

      // Force a fresh server round-trip so /dashboard and protected redirects
      // reflect the newly completed profile (no stale router cache).
      router.replace(finishTo);
      router.refresh();
    } catch {
      setFinishError(NETWORK_ERROR);
      setFinishing(false);
    }
  }

  const saveLabel =
    saveState === "saving"
      ? "Saving…"
      : saveState === "saved"
        ? "Saved"
        : saveState === "error"
          ? "Retry"
          : null;

  return (
    <div className="ob-workspace">
      <div className="ob-form-col">
        <div className="ob-step-meta">
          <span className="ob-step-label">
            {editMode ? "Editing profile" : `Step ${step} of 3`}
          </span>
          {saveLabel && (
            <span
              className={`ob-save-state ob-save-${saveState}`}
              role="status"
              aria-live="polite"
            >
              {saveLabel}
            </span>
          )}
        </div>
        <div className="ob-progress" aria-hidden="true">
          <div className="ob-progress-fill" data-step={step} />
        </div>

        <div key={step} className={`ob-step-panel ob-step-${stepDirection}`}>
          {saveError && (
            <div className="ob-alert" role="alert">
              {saveError}
            </div>
          )}

          {step === 1 && (
            <>
              <h1 className="ob-heading" tabIndex={-1} ref={headingRef}>
                Tell us about your business
              </h1>
              <StepBusiness
                state={step1}
                onChange={(patch) => setStep1((s) => ({ ...s, ...patch }))}
                fieldErrors={fieldErrors}
                ownerName={ownerName}
              />
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="ob-heading" tabIndex={-1} ref={headingRef}>
                What would you like to promote?
              </h1>
              <StepProducts
                products={products}
                onChange={setProducts}
                fieldErrors={fieldErrors}
              />
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="ob-heading" tabIndex={-1} ref={headingRef}>
                {editMode
                  ? "Review your profile"
                  : "What does growth look like for you?"}
              </h1>
              <StepGrowth
                state={step3}
                onChange={(patch) => setStep3((s) => ({ ...s, ...patch }))}
                fieldErrors={fieldErrors}
              />
            </>
          )}

          {/* Review appears after step 3 growth fields, driven by the same state */}
          {step === 3 && (
            <div className="ob-review-block">
              <h2 className="ob-review-title">Review</h2>
              <ReviewPanel
                step1={step1}
                products={products}
                step3={step3}
                onEdit={(s) => {
                  if (busy) return;
                  setStepDirection("back");
                  setStep(s);
                }}
                onFinish={handleFinish}
                finishing={finishing}
                error={finishError}
                isEditMode={editMode}
              />
            </div>
          )}
        </div>

        {/* Draft actions — hidden in edit mode: edits save only via the
            atomic finish in ReviewPanel. */}
        {!editMode && (
          <div className="ob-actions">
            {step > 1 && (
              <button
                type="button"
                className="ob-back-btn"
                onClick={handleBack}
                disabled={busy}
              >
                ← Back
              </button>
            )}
            {step < 3 && (
              <button
                type="button"
                className="ob-continue-btn"
                onClick={handleContinue}
                disabled={busy}
                aria-busy={saveState === "saving"}
              >
                {saveState === "saving" ? "Saving…" : "Continue →"}
              </button>
            )}
            <button
              type="button"
              className="ob-quiet-btn"
              onClick={handleSaveAndExit}
              disabled={busy}
            >
              Save and exit
            </button>
          </div>
        )}

        {/* Edit mode: free Back/Continue between steps 1–3 with local
            validation only; the finish button in ReviewPanel performs the
            single atomic all-steps save. */}
        {editMode && step < 3 && (
          <div className="ob-actions">
            {step > 1 && (
              <button
                type="button"
                className="ob-back-btn"
                onClick={handleBack}
                disabled={busy}
              >
                ← Back
              </button>
            )}
            <button
              type="button"
              className="ob-continue-btn"
              onClick={handleContinue}
              disabled={busy}
            >
              Continue →
            </button>
          </div>
        )}
      </div>

      <aside className="ob-preview-col" aria-label="Your business preview">
        <BusinessPreview step1={step1} products={products} step3={step3} />
      </aside>
    </div>
  );
}
