"use client";

import type { MealEntryStatus, RecipeRecord } from "@macro-tracker/db";
import { useRouter } from "next/navigation";
import { memo, useId, useRef, useState } from "react";

import { deleteRecipeAction, logRecipePortionAction, saveRecipeAction } from "@/lib/actions";
import { createClientMutationIdStore } from "@/lib/client-mutation-id";
import { prepareNavigationMotion } from "@/lib/navigation-motion";
import { buildRecipePortionMealEntryInput } from "@/lib/recipe-portion";
import { getLocalDateString } from "@/lib/startup-date";
import { useActionRunner } from "@/lib/use-action-runner";

import styles from "./planning.module.css";
import { MacroLine } from "./recipe-totals-bar";
import { ConfirmDeleteButton } from "./confirm-delete-button";

type RecipeCardProps = {
  recipe: RecipeRecord;
  selectedDate: string;
};

// Memoized to match MealCard: a parent re-render otherwise walks every card.
export const RecipeCard = memo(function RecipeCard({
  recipe,
  selectedDate,
}: RecipeCardProps) {
  const router = useRouter();
  const { run, isPending, error, setError, clearError } = useActionRunner();
  const [isExpanded, setIsExpanded] = useState(false);
  const [portionCount, setPortionCount] = useState("1");
  const [gramsConsumed, setGramsConsumed] = useState("");
  const [logged, setLogged] = useState(false);
  const [pickedStatus, setPickedStatus] = useState<MealEntryStatus | null>(null);
  const statusName = useId();
  const status = pickedStatus ?? (isExpanded && selectedDate > getLocalDateString() ? "planned" : "eaten");
  const mutationIds = useRef(createClientMutationIdStore());

  function handleLogPortion() {
    clearError();
    setLogged(false);
    const parsedPortionCount = Number(portionCount);
    const safePortionCount =
      Number.isFinite(parsedPortionCount) && parsedPortionCount > 0
        ? parsedPortionCount
        : 1;
    const trimmedGrams = gramsConsumed.trim();
    const parsedGrams = trimmedGrams ? Number(trimmedGrams) : null;

    if (
      parsedGrams != null &&
      (!Number.isFinite(parsedGrams) || parsedGrams <= 0)
    ) {
      setError("Enter grams greater than 0.");
      return;
    }

    // One key per (recipe, day, amount) intent, so a repeat tap reuses the id and the backend's unique index collapses the duplicate.
    const mutationKey = `${recipe.id}:${selectedDate}:${status}:${safePortionCount}:${parsedGrams ?? ""}`;

    run(
      () => {
        return logRecipePortionAction({
          recipeId: recipe.id,
          date: selectedDate,
          status,
          portionCount: safePortionCount,
          gramsConsumed: parsedGrams,
          clientMutationId: mutationIds.current.take(mutationKey),
        });
      },
      {
        fallbackError: "Unable to log portion.",
        refresh: true,
        onSuccess: () => {
          mutationIds.current.settle(mutationKey);
          setLogged(true);
        },
      },
    );
  }

  function handleDuplicate() {
    const duplicateFailed = "Unable to duplicate recipe.";
    run(
      () =>
        saveRecipeAction({
          label: `${recipe.label} (copy)`,
          portions: recipe.portions,
          totalCookedWeightG: recipe.totalCookedWeightG,
          ingredients: recipe.ingredients.map((ing) => ({
            productId: ing.productId ?? null,
            label: ing.label,
            quantity: ing.quantity ?? 1,
            unit: ing.unit ?? "serving",
            servingMultiplier: ing.servingMultiplier ?? 1,
            proteinG: ing.proteinG,
            carbsG: ing.carbsG,
            fatG: ing.fatG,
            caloriesKcal: ing.caloriesKcal,
          })),
        }),
      {
        fallbackError: duplicateFailed,
        onSuccess: (result) => {
          if (!result.recipe) {
            setError(duplicateFailed);
            return;
          }

          // The copy opens in its editor so the name and ingredients can be tweaked immediately.
          const href = `/recipes/${result.recipe.id}/edit?date=${selectedDate}`;
          prepareNavigationMotion(href, "screen");
          router.push(href);
        },
      },
    );
  }

  function handleDelete() {
    run(() => deleteRecipeAction({ id: recipe.id }), {
      fallbackError: "Unable to delete recipe.",
      refresh: true,
    });
  }

  const { perPortionMacros, totalMacros } = recipe;

  const grams = gramsConsumed.trim() ? Number(gramsConsumed) : null;
  const validGrams = grams === null ||
    (Number.isFinite(grams) && grams > 0 && (recipe.totalCookedWeightG ?? 0) > 0);
  const preview = isExpanded && validGrams
    ? buildRecipePortionMealEntryInput({
        recipe,
        date: selectedDate,
        status,
        portionCount: Number(portionCount),
        gramsConsumed: grams,
      })
    : null;

  return (
    <article className={styles.recipe}>
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
        className={styles.recipeToggle}
      >
        <div>
          <h3>{recipe.label}</h3>
          <p className={styles.meta}>
            {recipe.portions} portion{recipe.portions !== 1 ? "s" : ""}
            {recipe.totalCookedWeightG ? ` · ${recipe.totalCookedWeightG}g cooked` : ""}
          </p>
          <MacroLine {...perPortionMacros} />
        </div>
        <span className={styles.value}>
          {perPortionMacros.caloriesKcal} kcal
          <small>/ portion</small>
        </span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d={isExpanded ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5"} />
        </svg>
      </button>

      {isExpanded && (
        <div className={styles.recipeDetails}>
          <div className={styles.column}>
            <fieldset disabled={isPending}>
              <legend className={styles.fieldName}>Log as</legend>
              <div className={styles.statusOptions}>
                {(["eaten", "planned"] as const).map((option) => (
                  <label key={option}>
                    <input
                      type="radio"
                      className="sr-only"
                      name={statusName}
                      value={option}
                      checked={status === option}
                      onChange={() => {
                        setPickedStatus(option);
                        setLogged(false);
                      }}
                    />
                    {option === "eaten" ? "Eaten" : "Planned"}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={styles.fields}>
              <label>
                <span className={styles.fieldName}>Portions</span>
                <select
                  value={portionCount}
                  disabled={isPending || grams !== null}
                  onChange={(event) => {
                    setLogged(false);
                    setPortionCount(event.target.value);
                  }}
                >
                  <option value="0.5">0.5</option>
                  <option value="1">1</option>
                  <option value="1.5">1.5</option>
                  <option value="2">2</option>
                </select>
              </label>
              {recipe.totalCookedWeightG ? (
                <label>
                  <span className={styles.fieldName}>Grams</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.1"
                    step="any"
                    disabled={isPending}
                    value={gramsConsumed}
                    onChange={(event) => {
                      clearError();
                      setLogged(false);
                      setGramsConsumed(event.target.value);
                    }}
                    placeholder="Optional"
                  />
                </label>
              ) : null}
            </div>
            {preview && (
              <div aria-live="polite">
                <strong>{preview.caloriesKcal} kcal</strong>
                <MacroLine proteinG={preview.proteinG} carbsG={preview.carbsG} fatG={preview.fatG} />
              </div>
            )}
            {logged && !error && <p role="status" className={styles.meta}>Added to the food log.</p>}
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <button type="button" disabled={isPending} onClick={handleLogPortion} className={styles.primary}>
              {isPending ? "Saving..." : "Log portion"}
            </button>
          </div>
          <div className={styles.column}>
            <div>
              <h4 className={styles.caption}>Ingredients ({recipe.ingredients.length})</h4>
              {recipe.ingredients.map((ing) => (
                <div key={ing.id} className={styles.row}>
                  <div>
                    <span className={styles.name}>{ing.label}</span>
                    <p className={styles.meta}>{ing.quantity ?? 1} {ing.unit ?? "serving"}</p>
                    <MacroLine {...ing} />
                  </div>
                  <p className={styles.value}>{ing.caloriesKcal} <small>kcal</small></p>
                </div>
              ))}
            </div>
            <div>
              <h4 className={styles.caption}>Total Recipe</h4>
              <strong>{totalMacros.caloriesKcal} kcal</strong>
              <MacroLine {...totalMacros} />
            </div>

            <div className={styles.inline}>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDuplicate}
                className={styles.icon}
                aria-label={`Duplicate ${recipe.label}`}
                title="Duplicate recipe"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="5" width="8" height="8" rx="1.5" />
                  <path d="M3 11V4a1 1 0 0 1 1-1h7" />
                </svg>
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  const href = `/recipes/${recipe.id}/edit?date=${selectedDate}`;
                  prepareNavigationMotion(href, "screen");
                  router.push(href);
                }}
                className={styles.icon}
                aria-label={`Edit ${recipe.label}`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 2.5l2.5 2.5L5 13.5H2.5V11L11 2.5z" />
                </svg>
              </button>
              <ConfirmDeleteButton
                disabled={isPending}
                onConfirm={handleDelete}
                ariaLabel={`Delete ${recipe.label}`}
                className={styles.icon}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <line x1="4" y1="4" x2="12" y2="12" />
                  <line x1="12" y1="4" x2="4" y2="12" />
                </svg>
              </ConfirmDeleteButton>
            </div>
          </div>
        </div>
      )}
    </article>
  );
});
