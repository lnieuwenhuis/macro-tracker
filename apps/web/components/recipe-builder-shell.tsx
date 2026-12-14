"use client";

import type { MealTemplate, RecipeRecord } from "@macro-tracker/db";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import {
  saveRecipeAction,
} from "@/lib/actions";
import {
  findBlockingNumberInput,
  getNumberFieldError,
  snapshotNumberValidity,
} from "@/lib/number-input-validity";
import { parseDecimalInput } from "@/lib/numbers";
import { prepareNavigationMotion } from "@/lib/navigation-motion";
import type { OpenFoodFactsProduct } from "@/lib/openfoodfacts";
import { useActionRunner } from "@/lib/use-action-runner";

import { AddFoodButton } from "./add-food-button";
import { AppShell } from "./app-shell";
import { IngredientCard, type IngredientDraft } from "./ingredient-card";
import {
  ModalChunkDismissProvider,
  ModalChunkFallback,
  OverlayBackdropFallback,
} from "./modal-chunk-fallback";
import { LibraryHeading } from "./library-hub-nav";
import styles from "./planning.module.css";
import { RecipeTotalsBar } from "./recipe-totals-bar";
import { useTemplateMutations } from "./use-template-mutations";

// The dynamic() options must stay inline literals: the bundler analyzes them statically.
const BarcodeCaptureModals = dynamic(
  () => import("./barcode-capture-modals").then((mod) => mod.BarcodeCaptureModals),
  { loading: () => <OverlayBackdropFallback /> },
);
const PresetModal = dynamic(
  () => import("./preset-modal").then((mod) => mod.PresetModal),
  { loading: () => <ModalChunkFallback title="Meal Templates" /> },
);

type PresetMutationState =
  | { type: "save" }
  | { type: "update" | "delete"; presetId: string };

type RecipeBuilderShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  templates: MealTemplate[];
  mode: "create" | "edit";
  recipe?: RecipeRecord;
  todayStr?: string;
};

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * UI-29: portions must be a finite positive integer. Invalid text (including
 * an incomplete exponent with native badInput) blocks with an explanation and
 * preserves the entered text; valid input passes through unchanged.
 */
export function getRecipePortionsError(
  value: string,
  validity?: { badInput: boolean; rangeUnderflow: boolean; rangeOverflow: boolean },
): string | null {
  if (validity?.badInput) {
    return "Portions is not a valid number yet. Finish or clear it before saving.";
  }

  if (validity?.rangeUnderflow) {
    return "Portions must be at least 1.";
  }

  if (validity?.rangeOverflow) {
    return "Portions must be at most 999.";
  }

  return getNumberFieldError({
    value,
    label: "Portions",
    optional: false,
    integer: true,
    min: 1,
    max: 999,
  });
}

function describeRecipeBlockingInput(input: HTMLInputElement): string {
  const label = input.closest("label")?.querySelector("span")?.textContent?.trim();
  return label || input.getAttribute("name") || "Number";
}

function makeIngredientDraft(source: {
  clientId: string;
  productId?: string | null;
  label: string;
  quantity?: number | string;
  unit?: IngredientDraft["unit"];
  servingMultiplier?: number | string;
  proteinG: number | string;
  carbsG: number | string;
  fatG: number | string;
  caloriesKcal: number | string;
}): IngredientDraft {
  return {
    clientId: source.clientId,
    productId: source.productId ?? null,
    label: source.label,
    quantity: source.quantity == null ? "1" : String(source.quantity),
    unit: source.unit ?? "serving",
    servingMultiplier: source.servingMultiplier == null ? "1" : String(source.servingMultiplier),
    proteinG: String(source.proteinG),
    carbsG: String(source.carbsG),
    fatG: String(source.fatG),
    caloriesKcal: String(source.caloriesKcal),
  };
}

export function RecipeBuilderShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  templates: initialTemplates,
  mode,
  recipe,
  todayStr,
}: RecipeBuilderShellProps) {
  const router = useRouter();
  const { run, isPending, error, setError, clearError } = useActionRunner();
  const [label, setLabel] = useState(recipe?.label ?? "");
  const [portions, setPortions] = useState(String(recipe?.portions ?? 1));
  const [totalCookedWeightG, setTotalCookedWeightG] = useState(
    recipe?.totalCookedWeightG != null ? String(recipe.totalCookedWeightG) : "",
  );
  const formRef = useRef<HTMLDivElement>(null);
  const portionsRef = useRef<HTMLInputElement>(null);
  const cookedWeightRef = useRef<HTMLInputElement>(null);

  const [ingredients, setIngredients] = useState<IngredientDraft[]>(() => {
    if (!recipe) return [];
    return recipe.ingredients.map((ing) =>
      makeIngredientDraft({
        clientId: `ing-${ing.id}`,
        productId: ing.productId ?? null,
        label: ing.label,
        quantity: ing.quantity ?? 1,
        unit: ing.unit ?? "serving",
        servingMultiplier: ing.servingMultiplier ?? 1,
        proteinG: ing.proteinG,
        carbsG: ing.carbsG,
        fatG: ing.fatG,
        caloriesKcal: ing.caloriesKcal,
      }),
    );
  });

  const [showPresetsModal, setShowPresetsModal] = useState(false);
  const [localTemplates, setLocalTemplates] = useState<MealTemplate[]>(initialTemplates);
  const [presetMutation, setPresetMutation] = useState<PresetMutationState | null>(null);
  const [presetError, setPresetError] = useState<string | null>(null);
  const {
    handleSavePreset,
    handleDeletePreset,
    handleUpdatePreset,
  } = useTemplateMutations({
    localTemplates,
    setLocalTemplates,
    setPresetError,
    setPresetMutation,
  });

  const [showScanner, setShowScanner] = useState(false);
  const [scanResult, setScanResult] = useState<OpenFoodFactsProduct | null>(null);
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);

  // Also the dismissal handler for the lazy chunk fallbacks, so a slow chunk load can be cancelled.
  function dismissBarcodeCapture() {
    setShowScanner(false);
    setScanResult(null);
    setNotFoundBarcode(null);
  }

  function dismissPresetModal() {
    setPresetError(null);
    setShowPresetsModal(false);
  }

  const recipeTotals = useMemo(
    () =>
      ingredients.reduce(
        (totals, ing) => ({
          proteinG: totals.proteinG + toNumber(ing.proteinG),
          carbsG: totals.carbsG + toNumber(ing.carbsG),
          fatG: totals.fatG + toNumber(ing.fatG),
          caloriesKcal: totals.caloriesKcal + toNumber(ing.caloriesKcal),
        }),
        { proteinG: 0, carbsG: 0, fatG: 0, caloriesKcal: 0 },
      ),
    [ingredients],
  );
  const parsedPortions = Math.max(Math.round(toNumber(portions)), 1);

  function addEmptyIngredient() {
    setIngredients((prev) => [
      ...prev,
      makeIngredientDraft({
        clientId: `ing-${crypto.randomUUID()}`,
        label: "",
        quantity: "1",
        unit: "serving",
        servingMultiplier: "1",
        proteinG: "",
        carbsG: "",
        fatG: "",
        caloriesKcal: "",
      }),
    ]);
  }

  function addIngredientFromPreset(template: MealTemplate) {
    setIngredients((prev) => [
      ...prev,
      ...template.items.map((item) =>
        makeIngredientDraft({
          clientId: `ing-${crypto.randomUUID()}`,
          productId: item.productId ?? null,
          label: item.label,
          quantity: item.quantity,
          unit: item.unit,
          servingMultiplier: item.servingMultiplier,
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatG: item.fatG,
          caloriesKcal: item.caloriesKcal,
        }),
      ),
    ]);
    setShowPresetsModal(false);
  }

  function updateIngredient(clientId: string, draft: IngredientDraft) {
    setIngredients((prev) =>
      prev.map((ing) => (ing.clientId === clientId ? draft : ing)),
    );
    clearError();
  }

  function deleteIngredient(clientId: string) {
    setIngredients((prev) => prev.filter((ing) => ing.clientId !== clientId));
  }

  function duplicateIngredient(clientId: string) {
    setIngredients((prev) => {
      const source = prev.find((ing) => ing.clientId === clientId);
      if (!source) return prev;
      const index = prev.findIndex((ing) => ing.clientId === clientId);
      const copy: IngredientDraft = {
        ...source,
        clientId: `ing-${crypto.randomUUID()}`,
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  }

  function handleSave() {
    // UI-21/UI-29: native badInput/range blocks first so an incomplete `1e`
    // (React state "") cannot silently become 0/1, then parser checks cover
    // explicit -1/0/1.5. Legitimate empty optional nutrients still map to 0/1.
    const blocking = findBlockingNumberInput(formRef.current);
    if (blocking) {
      const snapshot = snapshotNumberValidity(blocking);
      const fieldLabel = describeRecipeBlockingInput(blocking);
      if (fieldLabel.toLowerCase().includes("portion")) {
        setError(getRecipePortionsError("", snapshot) ?? `${fieldLabel} is not valid.`);
      } else {
        setError(
          snapshot.rangeUnderflow
            ? `${fieldLabel} must be at least 0.`
            : `${fieldLabel} is not a valid number yet. Finish or clear it before saving.`,
        );
      }
      return;
    }

    const portionsError = getRecipePortionsError(
      portions,
      snapshotNumberValidity(portionsRef.current),
    );
    if (portionsError) {
      setError(portionsError);
      return;
    }

    const validPortions = Number(portions.trim());

    if (totalCookedWeightG.trim()) {
      const cookedError = getNumberFieldError({
        value: totalCookedWeightG,
        label: "Cooked weight",
        validity: snapshotNumberValidity(cookedWeightRef.current),
        optional: true,
        min: 0,
      });
      if (cookedError) {
        setError(cookedError);
        return;
      }
    }

    for (const ing of ingredients) {
      const name = ing.label.trim() || "Ingredient";
      const quantityRaw = (ing.quantity ?? "").trim();
      if (quantityRaw) {
        const quantityError = getNumberFieldError({
          value: quantityRaw,
          label: `Quantity for ${name}`,
          optional: true,
          min: 0,
        });
        if (quantityError || parseDecimalInput(quantityRaw) == null) {
          setError(quantityError ?? `Quantity for ${name} is not a valid number yet. Finish or clear it before saving.`);
          return;
        }
      }

      for (const nutrient of [
        { key: "proteinG", label: `Protein for ${name}` },
        { key: "carbsG", label: `Carbs for ${name}` },
        { key: "fatG", label: `Fat for ${name}` },
        { key: "caloriesKcal", label: `Calories for ${name}` },
      ] as const) {
        const raw = ing[nutrient.key].trim();
        if (!raw) {
          continue;
        }

        const nutrientError = getNumberFieldError({
          value: raw,
          label: nutrient.label,
          optional: true,
          min: 0,
        });
        if (nutrientError) {
          setError(nutrientError);
          return;
        }
      }
    }

    run(
      () =>
        saveRecipeAction({
          id: recipe?.id,
          label,
          portions: validPortions,
          totalCookedWeightG: totalCookedWeightG.trim()
            ? Math.max(toNumber(totalCookedWeightG), 0)
            : null,
          ingredients: ingredients.map((ing) => ({
            productId: ing.productId ?? null,
            label: ing.label,
            quantity: toNumber(ing.quantity || "1"),
            unit: ing.unit ?? "serving",
            servingMultiplier: toNumber(ing.servingMultiplier || "1"),
            proteinG: toNumber(ing.proteinG),
            carbsG: toNumber(ing.carbsG),
            fatG: toNumber(ing.fatG),
            caloriesKcal: Math.round(toNumber(ing.caloriesKcal)),
          })),
        }),
      {
        fallbackError: "Unable to save recipe.",
        refresh: true,
        onSuccess: () => {
          const href = `/recipes?date=${selectedDate}`;
          prepareNavigationMotion(href, "screen");
          router.push(href);
        },
      },
    );
  }

  const title = mode === "create" ? "New Recipe" : "Edit Recipe";
  const content = (
    <>
      <div ref={formRef} className={styles.page}>
        <div className={styles.editor}>
          <div className={styles.column}>
            <label>
              <span className={styles.fieldName}>Recipe Name</span>
              <input
                type="text"
                value={label}
                disabled={isPending}
                onChange={(e) => { setLabel(e.target.value); clearError(); }}
                placeholder="Pasta bolognese, overnight oats..."
                autoFocus={mode === "create"}
              />
            </label>
            <div className={styles.fields}>
              <label>
                <span className={styles.fieldName}>Portions</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="999"
                  step="1"
                  name="portions"
                  ref={portionsRef}
                  value={portions}
                  disabled={isPending}
                  onChange={(e) => { setPortions(e.target.value); clearError(); }}
                />
              </label>
              <label>
                <span className={styles.fieldName}>Cooked weight (g)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  name="totalCookedWeightG"
                  ref={cookedWeightRef}
                  value={totalCookedWeightG}
                  disabled={isPending}
                  onChange={(e) => { setTotalCookedWeightG(e.target.value); clearError(); }}
                  placeholder="Optional"
                />
              </label>
            </div>
          </div>
          <section className={styles.ingredients}>
            <div className={styles.heading}>
              <h2>Ingredients</h2>
              <AddFoodButton
                onCustom={addEmptyIngredient}
                onPreset={() => {
                  setPresetError(null);
                  setShowPresetsModal(true);
                }}
                onScan={() => {
                  setScanResult(null);
                  setNotFoundBarcode(null);
                  setShowScanner(true);
                }}
              />
            </div>
            {ingredients.length === 0 && (
              <div>
                <p className={styles.meta}>Add your first ingredient to calculate nutrition.</p>
                <div className={`${styles.actions} mt-3`}>
                  <button
                    className={styles.secondary}
                    type="button"
                    onClick={() => {
                      setPresetError(null);
                      setShowPresetsModal(true);
                    }}
                  >
                    From template
                  </button>
                  <button className={styles.secondary} type="button" onClick={addEmptyIngredient}>
                    Add custom
                  </button>
                </div>
              </div>
            )}
            {ingredients.map((ing) => (
              <IngredientCard
                key={ing.clientId}
                draft={ing}
                disabled={isPending}
                onChange={updateIngredient}
                onDelete={deleteIngredient}
                onDuplicate={duplicateIngredient}
              />
            ))}
            {ingredients.length > 0 && (
              <button type="button" className={styles.secondary} onClick={addEmptyIngredient} disabled={isPending}>
                <span aria-hidden="true">＋</span> Add custom
              </button>
            )}
          </section>
          <div className={styles.column}>
            {ingredients.length > 0 && (
              <RecipeTotalsBar
                totalProteinG={recipeTotals.proteinG}
                totalCarbsG={recipeTotals.carbsG}
                totalFatG={recipeTotals.fatG}
                totalCaloriesKcal={recipeTotals.caloriesKcal}
                portions={parsedPortions}
              />
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.actions}>
              <button type="button" className={styles.primary} disabled={isPending} onClick={handleSave}>
                {isPending ? "Saving..." : mode === "edit" ? "Update Recipe" : "Save Recipe"}
              </button>
              <button
                type="button"
                className={styles.secondary}
                disabled={isPending}
                onClick={() => {
                  const href = `/recipes?date=${selectedDate}`;
                  prepareNavigationMotion(href, "screen");
                  router.push(href);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>

      {showPresetsModal && (
        <ModalChunkDismissProvider onDismiss={dismissPresetModal}>
          <PresetModal
            presets={localTemplates}
            mutation={presetMutation}
            errorMessage={presetError}
            onClose={dismissPresetModal}
            onSelect={addIngredientFromPreset}
            onSave={handleSavePreset}
            onUpdate={handleUpdatePreset}
            onDelete={handleDeletePreset}
          />
        </ModalChunkDismissProvider>
      )}

      {/* Mirrors the component's own render condition so its chunk stays unloaded until a capture starts. */}
      {(showScanner || scanResult || notFoundBarcode) && (
        <ModalChunkDismissProvider onDismiss={dismissBarcodeCapture}>
      <BarcodeCaptureModals
        showScanner={showScanner}
        scanResult={scanResult}
        notFoundBarcode={notFoundBarcode}
        setShowScanner={setShowScanner}
        setScanResult={setScanResult}
        setNotFoundBarcode={setNotFoundBarcode}
        onAddToLog={(macros) => {
          setIngredients((prev) => [
            ...prev,
            {
              clientId: `ing-${crypto.randomUUID()}`,
              productId: macros.productId ?? null,
              label: macros.label,
              quantity: String(macros.quantity),
              unit: macros.unit,
              servingMultiplier: String(macros.servingMultiplier),
              proteinG: String(macros.proteinG),
              carbsG: String(macros.carbsG),
              fatG: String(macros.fatG),
              caloriesKcal: String(macros.caloriesKcal),
            },
          ]);
        }}
        onSaveAsPreset={(input) => handleSavePreset(input)}
      />
        </ModalChunkDismissProvider>
      )}
    </>
  );

  return (
    <AppShell
      userEmail={userEmail}
      canAccessAdmin={canAccessAdmin}
      selectedDate={selectedDate}
      title={title}
      topBar={({ openSettings }) => (
        <LibraryHeading
          title={title}
          selectedDate={selectedDate}
          openSettings={openSettings}
          userEmail={userEmail}
        />
      )}
      activeTab="recipes"
      todayStr={todayStr}
    >
      {content}
    </AppShell>
  );
}
