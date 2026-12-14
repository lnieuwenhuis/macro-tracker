"use client";

import type { BrowserFoodProduct, MealTemplateSummary, RecipeSummary } from "@macro-tracker/db";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";

import {
  filterLibraryItemsByQuery,
  normalizeLibraryQuery,
} from "@/lib/library-search";
import { isDayTemplate, isFoodItemTemplate } from "@/lib/template-macros";
import { AppShell } from "./app-shell";
import styles from "./planning.module.css";
import { MacroLine } from "./recipe-totals-bar";
import { LibraryHeading, LibraryHubNav } from "./library-hub-nav";
import { TransitionLink } from "./transition-link";

type LibraryShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  query: string;
  products: BrowserFoodProduct[];
  templates: MealTemplateSummary[];
  recipes: RecipeSummary[];
  todayStr?: string;
  // Invalid submitted queries stay on the page as an actionable message
  // with templates/recipes still usable; outages still use the boundary.
  searchError?: string | null;
};

const byLabel = (item: { label: string }) => item.label;

function LibraryTemplateSection({
  title,
  linkHref,
  linkLabel,
  templates,
  emptyFoundCopy,
  emptySavedCopy,
  hasActiveSearch,
}: {
  title: string;
  linkHref: string;
  linkLabel: string;
  templates: MealTemplateSummary[];
  emptyFoundCopy: string;
  emptySavedCopy: string;
  hasActiveSearch: boolean;
}) {
  return (
    <section>
      <div className={styles.heading}>
        <h2>{title}</h2>
        <TransitionLink href={linkHref} className={styles.action}>{linkLabel}</TransitionLink>
      </div>
      <div className={styles.list}>
        {templates.map((template) => (
          <article key={template.id} className={styles.row}>
            <div>
              <h3>{template.label}</h3>
              {isDayTemplate(template) && (
                <p className={styles.meta}>{template.itemCount} item{template.itemCount === 1 ? "" : "s"}</p>
              )}
              <MacroLine {...template.totalMacros} />
            </div>
            <p className={styles.value}>{template.totalMacros.caloriesKcal}<small>kcal</small></p>
          </article>
        ))}
        {templates.length === 0 && (
          <p className={styles.empty}>{hasActiveSearch ? emptyFoundCopy : emptySavedCopy}</p>
        )}
      </div>
    </section>
  );
}

export function LibraryShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  query,
  products,
  templates,
  recipes,
  todayStr,
  searchError,
}: LibraryShellProps) {
  const router = useRouter();
  const [search, setSearch] = useState(query);
  const [isSearching, startSearch] = useTransition();
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    setSearch(query);
  }, [query]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    params.set("date", selectedDate);
    startSearch(() => {
      router.push(`/library?${params.toString()}`);
    });
  }

  const foodItemTemplates = useMemo(
    () => templates.filter(isFoodItemTemplate),
    [templates],
  );
  const dayTemplates = useMemo(
    () => templates.filter(isDayTemplate),
    [templates],
  );
  const visibleFoodItemTemplates = useMemo(
    () => filterLibraryItemsByQuery(foodItemTemplates, deferredSearch, byLabel),
    [deferredSearch, foodItemTemplates],
  );
  const visibleDayTemplates = useMemo(
    () => filterLibraryItemsByQuery(dayTemplates, deferredSearch, byLabel),
    [dayTemplates, deferredSearch],
  );
  const visibleRecipes = useMemo(
    () => filterLibraryItemsByQuery(recipes, deferredSearch, byLabel),
    [deferredSearch, recipes],
  );
  const hasActiveTemplateSearch = normalizeLibraryQuery(deferredSearch).length > 0;
  // Foods shows server results for the last *submitted* query while the
  // template/recipe sections filter live on the typed query. Until the new
  // query is submitted the screen mixes two different terms, so the Foods
  // section is labeled with the query it actually reflects.
  const committedQuery = normalizeLibraryQuery(query);
  const foodsStale =
    committedQuery.length > 0 &&
    normalizeLibraryQuery(deferredSearch) !== committedQuery;

  return (
    <AppShell
      userEmail={userEmail}
      canAccessAdmin={canAccessAdmin}
      selectedDate={selectedDate}
      title="Food Library"
      activeTab="recipes"
      todayStr={todayStr}
      topBar={({ openSettings }) => (
        <LibraryHeading
          title="Food Library"
          selectedDate={selectedDate}
          openSettings={openSettings}
          userEmail={userEmail}
        />
      )}
    >
      <div className={styles.page}>
        <LibraryHubNav active="library" selectedDate={selectedDate} />
        <form onSubmit={submitSearch} role="search" className={`${styles.inline} mb-5`}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search library"
            aria-label="Search library"
          />
          <button type="submit" disabled={isSearching} className={styles.primary}>
            {isSearching ? "Searching..." : "Search"}
          </button>
        </form>

        <div className={styles.split}>
          <div className={styles.column}>
            <section>
              <div className={styles.heading}>
                <h2>Foods</h2>
                <TransitionLink href={`/recipes/new?date=${selectedDate}`} className={styles.action}>
                  <span aria-hidden="true">＋</span> New recipe
                </TransitionLink>
              </div>
              {foodsStale && (
                <p aria-live="polite" className={styles.empty}>
                  Food results are for &ldquo;{query.trim()}&rdquo;. Press Search to update them.
                </p>
              )}
              {searchError ? (
                <div role="alert" className={styles.error}>
                  <p>{searchError}</p>
                  <p className={styles.meta}>
                    Shorten the search to look through foods. Templates and recipes still filter as you type.
                  </p>
                </div>
              ) : products.length === 0 ? (
                <p className={styles.empty}>
                  {query ? "No food products found." : "Search to find foods."}
                </p>
              ) : (
                <div className={styles.list}>
                  {products.map((product) => (
                    <article key={product.id} className={styles.row}>
                      <div>
                        <h3>{product.name}</h3>
                        <p className={styles.meta}>{product.brand || product.source}</p>
                        <MacroLine
                          proteinG={product.proteinPer100}
                          carbsG={product.carbsPer100}
                          fatG={product.fatPer100}
                        />
                      </div>
                      <p className={styles.value}>
                        {product.caloriesPer100}
                        <small>kcal / 100{product.defaultServingUnit === "ml" || (product.servingVolumeMl && !product.servingWeightG) ? "ml" : "g"}</small>
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section>
              <div className={styles.heading}>
                <h2>Recipes</h2>
                <TransitionLink href={`/recipes?date=${selectedDate}`} className={styles.action}>
                  All recipes
                </TransitionLink>
              </div>
              <div className={styles.list}>
                {visibleRecipes.map((recipe) => (
                  <TransitionLink
                    key={recipe.id}
                    href={`/recipes/${recipe.id}/edit?date=${selectedDate}`}
                    className={styles.row}
                  >
                    <div>
                      <p className={styles.name}>{recipe.label}</p>
                      <p className={styles.meta}>
                        {recipe.portions} portion{recipe.portions !== 1 ? "s" : ""} · {recipe.perPortionMacros.caloriesKcal} kcal per portion
                      </p>
                    </div>
                    <span className={styles.action}>Edit</span>
                  </TransitionLink>
                ))}
                {visibleRecipes.length === 0 && <p className={styles.empty}>No recipes found.</p>}
              </div>
            </section>
          </div>
          <div className={styles.column}>
            <LibraryTemplateSection
              title="Food item templates"
              linkHref={`/?date=${selectedDate}&compose=template&templateKind=food`}
              linkLabel="Add"
              templates={visibleFoodItemTemplates}
              emptyFoundCopy="No food item templates found."
              emptySavedCopy="No food item templates saved."
              hasActiveSearch={hasActiveTemplateSearch}
            />

            <LibraryTemplateSection
              title="Day templates"
              linkHref={`/planner?date=${selectedDate}`}
              linkLabel="Planner"
              templates={visibleDayTemplates}
              emptyFoundCopy="No day templates found."
              emptySavedCopy="No day templates saved."
              hasActiveSearch={hasActiveTemplateSearch}
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
