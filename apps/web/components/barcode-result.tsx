"use client";

import type { QuantityUnit } from "@macro-tracker/db";
import { useState } from "react";

import { saveBarcodeFoodProductAction } from "@/lib/actions";
import { isFrameworkControlFlowError } from "@/lib/framework-control-flow";
import type { OpenFoodFactsProduct } from "@/lib/openfoodfacts";
import {
  parseNonNegativeNumber,
  parsePositiveNumber,
  roundToSingleDecimal,
  roundToTwoDecimals,
} from "@/lib/numbers";

import styles from "./capture.module.css";
import { CloseButton } from "./close-button";
import { ModalSurface } from "./modal-surface";
import { OverlayPortal } from "./overlay-portal";

type BarcodeResultProps = {
  product: OpenFoodFactsProduct | null;
  notFoundBarcode: string | null;
  onAddToLog: (input: BarcodeFoodSelection) => void;
  // UI-01: resolves true only when the template actually persisted.
  onSaveAsPreset: (input: BarcodeFoodSelection) => Promise<boolean>;
  onScanAnother: () => void;
  onClose: () => void;
};

export type BarcodeFoodSelection = {
  productId?: string | null;
  label: string;
  quantity: number;
  unit: QuantityUnit;
  servingMultiplier: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesKcal: number;
};

type ManualFormValues = {
  name: string;
  brands: string;
  caloriesKcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  servingSizeG: string;
};

function scaleValue(per100: number, grams: number): number {
  return roundToSingleDecimal((per100 * grams) / 100);
}

function scaleCalories(per100: number, grams: number): number {
  return Math.round((per100 * grams) / 100);
}

function parseMacroField(value: string): number {
  const parsed = parseNonNegativeNumber(value);
  return parsed == null ? 0 : roundToSingleDecimal(parsed);
}

function parseServingGrams(value: string): number {
  const grams = parsePositiveNumber(value);
  return grams == null ? 100 : roundToTwoDecimals(grams);
}

function NotFoundForm({
  barcode,
  onProductSaved,
  onScanAnother,
  onClose,
}: {
  barcode: string;
  onProductSaved: (product: OpenFoodFactsProduct) => void;
  onScanAnother: () => void;
  onClose: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState<ManualFormValues>({
    name: "",
    brands: "",
    caloriesKcal: "",
    proteinG: "",
    carbsG: "",
    fatG: "",
    servingSizeG: "",
  });

  function update(field: keyof ManualFormValues, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaveError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const name = form.name.trim();
    if (!name) {
      setSaveError("Product name is required.");
      return;
    }

    const caloriesKcal = Math.round(parseMacroField(form.caloriesKcal));
    const proteinG = parseMacroField(form.proteinG);
    const carbsG = parseMacroField(form.carbsG);
    const fatG = parseMacroField(form.fatG);
    const servingSizeRaw = parseMacroField(form.servingSizeG);
    const servingSizeG = servingSizeRaw > 0 ? servingSizeRaw : null;

    setIsSaving(true);
    setSaveError(null);

    try {
      const result = await saveBarcodeFoodProductAction({
        barcode,
        name,
        brands: form.brands.trim(),
        caloriesKcal,
        proteinG,
        carbsG,
        fatG,
        servingSizeG,
      });

      if (!result.ok || !result.product) {
        setSaveError(result.error ?? "Failed to save product.");
        return;
      }

      // Hand the saved product back up so the normal product view can render
      onProductSaved({
        productId: result.product.id,
        name: result.product.name,
        brands: result.product.brand,
        barcode: result.product.barcode ?? barcode,
        proteinG: result.product.proteinPer100,
        carbsG: result.product.carbsPer100,
        fatG: result.product.fatPer100,
        caloriesKcal: result.product.caloriesPer100,
        servingSizeG: result.product.servingWeightG,
        imageUrl: null,
        source: "custom",
      });
    } catch (error) {
      if (isFrameworkControlFlowError(error)) {
        throw error;
      }
      // Transport rejection (UI-05): keep the form open with a retryable error.
      setSaveError("Failed to save product.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!showForm) {
    return (
      <div className="fixed inset-0 z-50">
        <div
          className="absolute inset-0 bg-black/40"
          onClick={onClose}
        />
        <ModalSurface
          ariaLabel="Product not found"
          onClose={onClose}
          className={styles.panel}
        >
          <div className={styles.heading}>
            <h3>Product not found</h3>
            <CloseButton onClick={onClose} />
          </div>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Barcode <span className="font-mono">{barcode}</span> wasn&apos;t
            found in any of our databases. Add it yourself so everyone can
            benefit!
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onScanAnother}
              className={styles.secondary}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className={styles.primary}
            >
              Add product
            </button>
          </div>
        </ModalSurface>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => {
          if (!isSaving) {
            onClose();
          }
        }}
      />
      <ModalSurface
        ariaLabel="Add a product"
        onClose={onClose}
        dismissable={!isSaving}
        className={styles.panel}
      >
        <div className={styles.heading}>
          <div>
            <h3>
              Add product
            </h3>
            <p className="text-xs text-[var(--color-muted)]">
              Barcode{" "}
              <span className="font-mono">{barcode}</span>
            </p>
          </div>
          <CloseButton
            onClick={() => {
              if (!isSaving) {
                onClose();
              }
            }}
            disabled={isSaving}
          />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="product-name" className="text-xs font-medium text-[var(--color-muted)]">
              Product name <span className="text-[var(--color-danger)]">*</span>
            </label>
            <input
              id="product-name"
              type="text"
              required
              placeholder="e.g. Pindakaas"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              className={`${styles.field} mt-1`}
            />
          </div>

          <div>
            <label htmlFor="product-brand" className="text-xs font-medium text-[var(--color-muted)]">
              Brand
            </label>
            <input
              id="product-brand"
              type="text"
              placeholder="e.g. Calvé"
              value={form.brands}
              onChange={(e) => update("brands", e.target.value)}
              className={`${styles.field} mt-1`}
            />
          </div>

          <p className={styles.kicker}>
            Nutrition per 100 g
          </p>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  field: "caloriesKcal" as const,
                  label: "Calories (kcal)",
                  color: "var(--color-bar-calories)",
                },
                {
                  field: "proteinG" as const,
                  label: "Protein (g)",
                  color: "var(--color-bar-protein)",
                },
                {
                  field: "carbsG" as const,
                  label: "Carbs (g)",
                  color: "var(--color-bar-carbs)",
                },
                {
                  field: "fatG" as const,
                  label: "Fat (g)",
                  color: "var(--color-bar-fat)",
                },
              ] as const
            ).map(({ field, label, color }) => (
              <div key={field}>
                <label
                  htmlFor={`product-${field}`}
                  className="text-xs font-medium"
                  style={{ color }}
                >
                  {label}
                </label>
                <input
                  id={`product-${field}`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  placeholder="0"
                  value={form[field]}
                  onChange={(e) => update(field, e.target.value)}
                  className={`${styles.field} mt-1`}
                />
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="default-serving" className="text-xs font-medium text-[var(--color-muted)]">
              Default serving size (g) — optional
            </label>
            <input
              id="default-serving"
              type="number"
              inputMode="decimal"
              min="1"
              step="1"
              placeholder="e.g. 30"
              value={form.servingSizeG}
              onChange={(e) => update("servingSizeG", e.target.value)}
              className={`${styles.field} mt-1`}
            />
          </div>

          {saveError && (
            <p role="alert" className="rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] px-3 py-2 text-xs text-[var(--color-danger)]">
              {saveError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className={styles.secondary}
            >
              Back
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={styles.primary}
            >
              {isSaving ? "Saving…" : "Save product"}
            </button>
          </div>
        </form>
      </ModalSurface>
    </div>
  );
}

type EditedValues = {
  name: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  caloriesKcal: string;
};

function emptyEdited(): EditedValues {
  return { name: "", proteinG: "", carbsG: "", fatG: "", caloriesKcal: "" };
}

export function BarcodeResult({
  product,
  notFoundBarcode,
  onAddToLog,
  onSaveAsPreset,
  onScanAnother,
  onClose,
}: BarcodeResultProps) {
  // A product manually entered this session — treated the same as a found one
  const [communityProduct, setCommunityProduct] =
    useState<OpenFoodFactsProduct | null>(null);

  const displayProduct = communityProduct ?? product;

  const defaultServing = displayProduct?.servingSizeG ?? 100;
  const [servingG, setServingG] = useState(String(defaultServing));
  const [savedPreset, setSavedPreset] = useState(false);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetError, setPresetError] = useState<string | null>(null);
  // While editing, add-to-log and save-as-template send these raw values instead of the scaled ones.
  const [isEditing, setIsEditing] = useState(false);
  const [edited, setEdited] = useState<EditedValues>(emptyEdited);

  const serving = parseServingGrams(servingG);

  if (!displayProduct && notFoundBarcode) {
    return (
      <OverlayPortal>
        <NotFoundForm
          barcode={notFoundBarcode}
          onProductSaved={(saved) => {
            setCommunityProduct(saved);
            // Reset serving size to the new product's default
            setServingG(String(saved.servingSizeG ?? 100));
          }}
          onScanAnother={onScanAnother}
          onClose={onClose}
        />
      </OverlayPortal>
    );
  }

  if (!displayProduct) return null;

  const scaled = {
    proteinG: scaleValue(displayProduct.proteinG, serving),
    carbsG: scaleValue(displayProduct.carbsG, serving),
    fatG: scaleValue(displayProduct.fatG, serving),
    caloriesKcal: scaleCalories(displayProduct.caloriesKcal, serving),
  };

  const displayLabel = displayProduct.brands
    ? `${displayProduct.name} (${displayProduct.brands})`
    : displayProduct.name;

  function startEditing() {
    setEdited({
      name: displayLabel,
      proteinG: String(scaled.proteinG),
      carbsG: String(scaled.carbsG),
      fatG: String(scaled.fatG),
      caloriesKcal: String(scaled.caloriesKcal),
    });
    setIsEditing(true);
  }

  function cancelEditing() {
    setEdited(emptyEdited());
    setIsEditing(false);
  }

  function valuesToSubmit() {
    const quantityMetadata = {
      quantity: serving,
      unit: "g" as const,
      servingMultiplier: 1,
    };

    if (isEditing) {
      return {
        productId: null,
        label: edited.name.trim() || displayLabel,
        ...quantityMetadata,
        proteinG: parseMacroField(edited.proteinG),
        carbsG: parseMacroField(edited.carbsG),
        fatG: parseMacroField(edited.fatG),
        caloriesKcal: Math.round(parseMacroField(edited.caloriesKcal)),
      };
    }
    return {
      productId: displayProduct?.productId ?? null,
      label: displayLabel,
      ...quantityMetadata,
      ...scaled,
    };
  }

  function updateEdited(field: keyof EditedValues, value: string) {
    // Decimal-comma normalization is numeric-only; the product label keeps
    // commas verbatim (UI-09: "Yoghurt, Grieks" must not become "Yoghurt. Grieks").
    if (field === "name") {
      setEdited((prev) => ({ ...prev, [field]: value }));
      return;
    }
    setEdited((prev) => ({ ...prev, [field]: value.replace(/,/g, ".") }));
  }

  // UI-01: only mark Saved after the async save actually succeeds; failures
  // (resolved false or transport rejection) keep retry available.
  async function handleSavePreset() {
    if (savedPreset || isSavingPreset) {
      return;
    }
    setIsSavingPreset(true);
    setPresetError(null);
    try {
      const saved = await onSaveAsPreset(valuesToSubmit());
      if (saved) {
        setSavedPreset(true);
      } else {
        setPresetError("Unable to save template.");
      }
    } catch (error) {
      if (isFrameworkControlFlowError(error)) {
        throw error;
      }
      setPresetError("Unable to save template.");
    } finally {
      setIsSavingPreset(false);
    }
  }

  function sourceLabel(
    source: OpenFoodFactsProduct["source"],
  ): string {
    switch (source) {
      case "openfoodfacts":
        return "OpenFoodFacts";
      case "albert_heijn":
        return "Albert Heijn";
      case "jumbo":
        return "Jumbo";
      case "custom":
        return "Community";
      default:
        return "";
    }
  }

  return (
    <OverlayPortal>
      <div className="fixed inset-0 z-50">
        <div
          className="absolute inset-0 bg-black/40"
          onClick={onClose}
        />
        <ModalSurface
          ariaLabel="Scanned product"
          onClose={onClose}
          className={styles.panel}
        >
          <div className={`${styles.heading} ${styles.productHeading}`}>
            <div className="min-w-0 flex-1">
              <h3>
                {displayProduct.name}
              </h3>
              {displayProduct.brands && (
                <p className="text-xs text-[var(--color-muted)]">
                  {displayProduct.brands}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={isEditing ? cancelEditing : startEditing}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition ${
                isEditing
                  ? "bg-[var(--color-accent)]/15 text-[var(--color-accent)]"
                  : "text-[var(--color-muted)] hover:text-[var(--color-accent)]"
              }`}
              aria-label={isEditing ? "Discard edits" : "Edit values"}
              title={isEditing ? "Discard edits" : "Edit values"}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9.5 2.5l2 2L4 12H2v-2L9.5 2.5z" />
              </svg>
            </button>
            <CloseButton onClick={onClose} />
          </div>

          {!isEditing && (
            <div className="mt-4">
              <label htmlFor="serving-size" className="text-xs text-[var(--color-muted)]">
                Serving size (g)
              </label>
              <input
                id="serving-size"
                type="number"
                inputMode="decimal"
                step="1"
                min="1"
                value={servingG}
                onChange={(e) => setServingG(e.target.value)}
                className={`${styles.field} mt-1`}
              />
            </div>
          )}

          {isEditing && (
            <div className="mt-4">
              <label htmlFor="scanned-name" className="text-xs text-[var(--color-muted)]">Name</label>
              <input
                id="scanned-name"
                type="text"
                value={edited.name}
                onChange={(e) => updateEdited("name", e.target.value)}
                className={`${styles.field} mt-1`}
              />
            </div>
          )}

          <div className={styles.nutrients}>
            {(
              [
                {
                  field: "caloriesKcal" as const,
                  label: "Calories",
                  unit: "kcal",
                  color: "var(--color-bar-calories)",
                  step: "1",
                  scaledValue: scaled.caloriesKcal,
                },
                {
                  field: "proteinG" as const,
                  label: "Protein",
                  unit: "g",
                  color: "var(--color-bar-protein)",
                  step: "0.1",
                  scaledValue: scaled.proteinG,
                },
                {
                  field: "carbsG" as const,
                  label: "Carbs",
                  unit: "g",
                  color: "var(--color-bar-carbs)",
                  step: "0.1",
                  scaledValue: scaled.carbsG,
                },
                {
                  field: "fatG" as const,
                  label: "Fat",
                  unit: "g",
                  color: "var(--color-bar-fat)",
                  step: "0.1",
                  scaledValue: scaled.fatG,
                },
              ] as const
            ).map(({ field, label, unit, color, step, scaledValue }) => (
              <div
                key={label}
                style={{ color }}
              >
                <span className={styles.kicker}>
                  {label}
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    step={step}
                    value={edited[field]}
                    onChange={(e) => updateEdited(field, e.target.value)}
                    className="mt-1 w-full font-bold"
                    style={{ color }}
                    aria-label={`${label} in ${unit}`}
                  />
                ) : (
                  <p
                    className="mt-0.5 text-lg font-bold tabular-nums"
                    style={{ color }}
                  >
                    {`${scaledValue}${unit === "kcal" ? " kcal" : "g"}`}
                  </p>
                )}
              </div>
            ))}
          </div>

          {isEditing ? (
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              Editing values directly. Serving size scaling is paused.
            </p>
          ) : (
            <p className="mt-2 text-xs text-[var(--color-muted)]">
              Values per {serving}g
              {serving !== 100
                ? ` (per 100g: ${displayProduct.caloriesKcal} kcal)`
                : ""}
              {displayProduct.source && (
                <span className="ml-1">
                  &middot; {sourceLabel(displayProduct.source)}
                </span>
              )}
            </p>
          )}

          <div className="mt-5 space-y-2">
            <button
              type="button"
              onClick={() => onAddToLog(valuesToSubmit())}
              className={styles.primary}
            >
              Add to log
            </button>
            {presetError ? (
              <p role="alert" className="rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] px-3 py-2 text-xs text-[var(--color-danger)]">
                {presetError}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={savedPreset || isSavingPreset}
                onClick={() => void handleSavePreset()}
                className={styles.secondary}
              >
                {savedPreset ? "Saved!" : isSavingPreset ? "Saving…" : "Save as template"}
              </button>
              <button
                type="button"
                onClick={onScanAnother}
                className={styles.secondary}
              >
                Scan another
              </button>
            </div>
          </div>
        </ModalSurface>
      </div>
    </OverlayPortal>
  );
}
