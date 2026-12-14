"use client";

import type { RecipeSummary } from "@macro-tracker/db";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./capture.module.css";
import { CompactModal } from "./compact-modal";

type RecipePickerModalProps = {
  recipes: RecipeSummary[];
  onClose: () => void;
  onSelect: (recipe: RecipeSummary) => void;
};

export function RecipePickerModal({
  recipes,
  onClose,
  onSelect,
}: RecipePickerModalProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleRecipes = useMemo(
    () =>
      normalizedQuery
        ? recipes.filter((recipe) =>
            recipe.label.toLowerCase().includes(normalizedQuery),
          )
        : recipes,
    [normalizedQuery, recipes],
  );
  const emptyCopy =
    recipes.length === 0
      ? "No recipes yet — create one from the Recipes page."
      : visibleRecipes.length === 0
        ? "No recipes found."
        : null;

  return (
    <CompactModal ariaLabel="Pick a Recipe" title="Pick a Recipe" onClose={onClose}>
        {recipes.length > 0 ? (
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search recipes"
            aria-label="Search recipes"
            className={styles.field}
          />
        ) : null}

        {emptyCopy ? (
          <p className="py-3 text-center text-sm text-[var(--color-muted)]">
            {emptyCopy}
          </p>
        ) : null}

        {visibleRecipes.length > 0 && (
          <div>
            {visibleRecipes.map((recipe) => (
              <div
                key={recipe.id}
                className={styles.result}
              >
                <div className="min-w-0 flex-1">
                  <p className={styles.resultName}>
                    {recipe.label}
                  </p>
                  <div className={styles.facts}>
                    <span className="text-xs font-semibold text-[var(--color-bar-protein)]">
                      P {recipe.perPortionMacros.proteinG}g
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-bar-carbs)]">
                      C {recipe.perPortionMacros.carbsG}g
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-bar-fat)]">
                      F {recipe.perPortionMacros.fatG}g
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-muted)]">
                      {recipe.perPortionMacros.caloriesKcal} kcal
                    </span>
                    <span className="text-xs text-[var(--color-muted)]">
                      / portion
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelect(recipe)}
                  className={styles.smallAction}
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
    </CompactModal>
  );
}
