"use client";

import type { QuantityUnit } from "@macro-tracker/db";
import { memo } from "react";

import styles from "./planning.module.css";
import { NumberInputField } from "./number-input-field";

type IngredientDraft = {
  clientId: string;
  productId?: string | null;
  label: string;
  quantity?: string;
  unit?: QuantityUnit;
  servingMultiplier?: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  caloriesKcal: string;
};

type IngredientCardProps = {
  draft: IngredientDraft;
  disabled?: boolean;
  onChange: (clientId: string, draft: IngredientDraft) => void;
  onDelete: (clientId: string) => void;
  onDuplicate: (clientId: string) => void;
};

// Memoized to match MealCard: editing one ingredient otherwise re-renders the whole list.
export const IngredientCard = memo(function IngredientCard({
  draft,
  disabled,
  onChange,
  onDelete,
  onDuplicate,
}: IngredientCardProps) {
  function update(field: keyof IngredientDraft, value: string) {
    onChange(draft.clientId, { ...draft, [field]: value });
  }

  return (
    <article className={styles.ingredient}>
      <div className={styles.inline}>
        <label className="block min-w-0 flex-1">
          <span>
            Name
          </span>
          <input
            type="text"
            value={draft.label}
            disabled={disabled}
            onChange={(e) => update("label", e.target.value)}
            placeholder="Chicken breast, rice..."
          />
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onDuplicate(draft.clientId)}
          className={styles.icon}
          aria-label={`Duplicate ${draft.label || "ingredient"}`}
          title="Duplicate"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="5" y="5" width="8" height="8" rx="1.5" />
            <path d="M3 11V4a1 1 0 0 1 1-1h7" />
          </svg>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onDelete(draft.clientId)}
          className={styles.icon}
          aria-label={`Remove ${draft.label || "ingredient"}`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <line x1="4" y1="4" x2="12" y2="12" />
            <line x1="12" y1="4" x2="4" y2="12" />
          </svg>
        </button>
      </div>
      <div className={styles.fields}>
        <NumberInputField
          label="Quantity"
          value={draft.quantity ?? "1"}
          unit={draft.unit ?? "serving"}
          step="0.01"
          name="quantity"
          unitClassName="hidden"
          disabled={disabled}
          onChange={(value) => update("quantity", value)}
        />
        <label className="block">
          <span>
            Unit
          </span>
          <select
            value={draft.unit ?? "serving"}
            disabled={disabled}
            onChange={(event) => update("unit", event.target.value)}
          >
            <option value="g">g</option>
            <option value="ml">ml</option>
            <option value="serving">serving</option>
            <option value="count">count</option>
          </select>
        </label>
      </div>
      <div className={styles.nutrients}>
        <NumberInputField
          label="Protein"
          value={draft.proteinG}
          unit="g"
          step="0.1"
          name="proteinG"
          disabled={disabled}
          onChange={(v) => update("proteinG", v)}
        />
        <NumberInputField
          label="Carbs"
          value={draft.carbsG}
          unit="g"
          step="0.1"
          name="carbsG"
          disabled={disabled}
          onChange={(v) => update("carbsG", v)}
        />
        <NumberInputField
          label="Fat"
          value={draft.fatG}
          unit="g"
          step="0.1"
          name="fatG"
          disabled={disabled}
          onChange={(v) => update("fatG", v)}
        />
        <NumberInputField
          label="Calories"
          value={draft.caloriesKcal}
          unit="kcal"
          step="1"
          name="caloriesKcal"
          disabled={disabled}
          onChange={(v) => update("caloriesKcal", v)}
        />
      </div>
    </article>
  );
});

export type { IngredientDraft };
