"use client";

import Image from "next/image";
import {
  formatPaise,
  rupeesToPaise,
  type ClientProduct,
} from "@/lib/business/profile";
import type { Step1State } from "./StepBusiness";
import type { Step3State } from "./StepGrowth";

interface BusinessPreviewProps {
  step1: Step1State;
  products: ClientProduct[];
  step3: Step3State;
}

export default function BusinessPreview({ step1, products, step3 }: BusinessPreviewProps) {
  const name = step1.business_name.trim() || "Your business";
  const monogram = name.slice(0, 1).toUpperCase();
  const category =
    step1.category === "Other" && step1.custom_category.trim()
      ? step1.custom_category.trim()
      : step1.category || null;
  const place =
    [step1.neighborhood.trim(), step1.city.trim()].filter(Boolean).join(", ") || null;

  const featured = products.find((p) => p.featured) ?? products[0] ?? null;
  const featuredName = featured?.name.trim() || null;
  const featuredPaise = featured ? rupeesToPaise(featured.price) : null;

  return (
    <div className="ob-preview">
      <span className="ob-preview-label">Your business preview</span>
      <div className="ob-preview-card">
        <div className="ob-preview-cafe" aria-hidden="true">
          <Image
            src="/images/hero-neighborhood.png"
            alt=""
            fill
            sizes="(max-width: 960px) 100vw, 460px"
            className="ob-preview-img"
          />
        </div>

        <div className="ob-preview-body">
          <div className="ob-preview-head">
            <div className="ob-monogram" aria-hidden="true">
              {monogram}
            </div>
            <div>
              <span className="ob-preview-name">{name}</span>
              <span className="ob-preview-meta">
                {category ?? "Category not set"}
                {place ? ` · ${place}` : ""}
              </span>
            </div>
          </div>

          <dl className="ob-preview-list">
            <div>
              <dt>Featured product</dt>
              <dd>
                {featuredName ? (
                  featuredPaise !== null ? (
                    <>
                      {featuredName} · {formatPaise(featuredPaise)}
                    </>
                  ) : (
                    featuredName
                  )
                ) : (
                  <em>Add a product to see it here</em>
                )}
              </dd>
            </div>
            <div>
              <dt>Goal</dt>
              <dd>{step3.goal || <em>Choose a goal in step 3</em>}</dd>
            </div>
            <div>
              <dt>Channels</dt>
              <dd>
                {step3.channels.length > 0 ? (
                  step3.channels.join(", ")
                ) : (
                  <em>Select channels in step 3</em>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
