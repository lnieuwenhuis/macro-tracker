"use client";

import type { RecipeRecord } from "@macro-tracker/db";

import { useState } from "react";

import { filterLibraryItemsByQuery } from "@/lib/library-search";

import styles from "./planning.module.css";
import { AppShell } from "./app-shell";
import { LibraryHeading, LibraryHubNav } from "./library-hub-nav";
import { RecipeCard } from "./recipe-card";
import { TransitionLink } from "./transition-link";

type RecipesShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  recipes: RecipeRecord[];
  todayStr?: string;
};

export function RecipesShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  recipes,
  todayStr,
}: RecipesShellProps) {
  const [query, setQuery] = useState("");
  const visibleRecipes = filterLibraryItemsByQuery(recipes, query, (recipe) => recipe.label);

  return (
    <AppShell
      userEmail={userEmail}
      canAccessAdmin={canAccessAdmin}
      selectedDate={selectedDate}
      title="Recipes"
      activeTab="recipes"
      todayStr={todayStr}
      topBar={({ openSettings }) => (
        <LibraryHeading
          title="Recipes"
          selectedDate={selectedDate}
          openSettings={openSettings}
          userEmail={userEmail}
        />
      )}
    >
      <div className={styles.page}>
        <LibraryHubNav active="recipes" selectedDate={selectedDate} />
        <div className={`${styles.inline} mb-5`}>
          <input
            type="search"
            aria-label="Search recipes"
            placeholder="Search recipes"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <TransitionLink href={`/recipes/new?date=${selectedDate}`} className={styles.primary}>
            <span aria-hidden="true">＋</span> New Recipe
          </TransitionLink>
        </div>

        {recipes.length === 0 ? (
          <p className={styles.empty}>No recipes yet — create one to get started.</p>
        ) : visibleRecipes.length === 0 ? (
          <p className={styles.empty}>No recipes found.</p>
        ) : (
          <div className={styles.recipeList}>
            {visibleRecipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} selectedDate={selectedDate} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
