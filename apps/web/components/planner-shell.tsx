"use client";

import type { MealTemplateSummary, PlannedShoppingSummary } from "@macro-tracker/db";
import { isValidDateString } from "@macro-tracker/db";
import { useDeferredValue, useMemo, useState } from "react";

import {
  applyTemplateAction,
  createTemplateFromDateAction,
} from "@/lib/actions";
import { isDayTemplate, isFoodItemTemplate } from "@/lib/template-macros";
import { formatShortDate } from "@/lib/formatting";
import {
  buildShoppingList,
  formatShoppingListText,
} from "@/lib/shopping-list";
import { useActionRunner } from "@/lib/use-action-runner";

import { AppShell } from "./app-shell";
import { useTabsKeyboard } from "./accessible-tabs";
import styles from "./planning.module.css";
import { MacroLine } from "./recipe-totals-bar";
import { LibraryHeading, LibraryHubNav } from "./library-hub-nav";
import { TransitionLink } from "./transition-link";

type PlannerShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  templates: MealTemplateSummary[];
  recipeCount: number;
  selectedDayEntryCount: number;
  selectedDayPlannedCaloriesKcal: number;
  shoppingSummaries: PlannedShoppingSummary[];
  todayStr?: string;
};

type PlannerMode = "templates" | "shopping";

function formatShoppingQuantity(value: number) {
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function PlannerShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  templates,
  recipeCount,
  selectedDayEntryCount,
  selectedDayPlannedCaloriesKcal,
  shoppingSummaries,
  todayStr,
}: PlannerShellProps) {
  const { run, isPending, error, setError } = useActionRunner();
  const [templateLabel, setTemplateLabel] = useState("");
  const [templateSearch, setTemplateSearch] = useState("");
  const [activeMode, setActiveMode] = useState<PlannerMode>("templates");
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const plannerTabIds = ["templates", "shopping"] as const;
  const { tabProps: plannerTabProps, panelProps: plannerPanelProps } =
    useTabsKeyboard(plannerTabIds, activeMode, (next) => {
      setActiveMode(next);
      setCopyStatus(null);
    });
  const defaultShoppingStartDate = shoppingSummaries[0]?.date ?? selectedDate;
  const defaultShoppingEndDate =
    shoppingSummaries[shoppingSummaries.length - 1]?.date ?? selectedDate;
  const [shoppingStartDate, setShoppingStartDate] = useState(
    defaultShoppingStartDate,
  );
  const [shoppingEndDate, setShoppingEndDate] = useState(defaultShoppingEndDate);
  const deferredTemplateSearch = useDeferredValue(templateSearch);
  const normalizedTemplateSearch = deferredTemplateSearch.trim().toLowerCase();
  const foodItemTemplates = useMemo(
    () => templates.filter(isFoodItemTemplate),
    [templates],
  );
  const dayTemplates = useMemo(
    () => templates.filter(isDayTemplate),
    [templates],
  );
  const visibleDayTemplates = useMemo(
    () =>
      normalizedTemplateSearch
        ? dayTemplates.filter((template) =>
            template.label.toLowerCase().includes(normalizedTemplateSearch),
          )
        : dayTemplates,
    [dayTemplates, normalizedTemplateSearch],
  );
  const selectedDaySummary = `${selectedDayEntryCount} ${selectedDayEntryCount === 1 ? "entry" : "entries"}, ${selectedDayPlannedCaloriesKcal} planned kcal`;
  // Date inputs hold raw editable text, which is empty/incomplete mid-edit.
  // Filtering and formatting only ever read these validated snapshots, so
  // clearing a field never throws and the page stays usable while typing.
  const effectiveShoppingStartDate = isValidDateString(shoppingStartDate)
    ? shoppingStartDate
    : defaultShoppingStartDate;
  const effectiveShoppingEndDate = isValidDateString(shoppingEndDate)
    ? shoppingEndDate
    : defaultShoppingEndDate;
  const filteredShoppingSummaries = useMemo(
    () =>
      shoppingSummaries.filter(
        (summary) =>
          summary.date >= effectiveShoppingStartDate &&
          summary.date <= effectiveShoppingEndDate,
      ),
    [effectiveShoppingEndDate, effectiveShoppingStartDate, shoppingSummaries],
  );
  const shoppingItems = useMemo(
    () => buildShoppingList(filteredShoppingSummaries),
    [filteredShoppingSummaries],
  );
  const shoppingText = useMemo(
    () => formatShoppingListText(shoppingItems),
    [shoppingItems],
  );
  const shoppingRangeLabel = `${formatShortDate(effectiveShoppingStartDate)} to ${formatShortDate(
    effectiveShoppingEndDate,
  )}`;
  const templateTiles = [
    {
      label: "Food items",
      count: foodItemTemplates.length,
      href: `/?date=${selectedDate}&compose=template&templateKind=food`,
      active: false,
    },
    {
      label: "Recipes",
      count: recipeCount,
      href: `/recipes?date=${selectedDate}`,
      active: false,
    },
    {
      label: "Days",
      count: dayTemplates.length,
      href: `/planner?date=${selectedDate}`,
      active: true,
    },
  ];

  function applyTemplate(templateId: string) {
    run(
      () =>
        applyTemplateAction({
          templateId,
          date: selectedDate,
          status: "planned",
        }),
      { fallbackError: "Unable to apply template.", refresh: true },
    );
  }

  function saveDateAsTemplate() {
    const label = templateLabel.trim();
    if (!label) {
      setError("Template name is required.");
      return;
    }

    run(
      () =>
        createTemplateFromDateAction({ date: selectedDate, type: "day", label }),
      {
        fallbackError: "Unable to create template.",
        refresh: true,
        onSuccess: () => setTemplateLabel(""),
      },
    );
  }

  function updateShoppingStartDate(value: string) {
    setShoppingStartDate(value);
    if (
      isValidDateString(value) &&
      isValidDateString(shoppingEndDate) &&
      value > shoppingEndDate
    ) {
      setShoppingEndDate(value);
    }
    setCopyStatus(null);
  }

  function updateShoppingEndDate(value: string) {
    setShoppingEndDate(value);
    if (
      isValidDateString(value) &&
      isValidDateString(shoppingStartDate) &&
      value < shoppingStartDate
    ) {
      setShoppingStartDate(value);
    }
    setCopyStatus(null);
  }

  async function copyShoppingList() {
    setCopyStatus(null);
    try {
      await navigator.clipboard.writeText(shoppingText);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Unable to copy");
    }
  }

  return (
    <AppShell
      userEmail={userEmail}
      canAccessAdmin={canAccessAdmin}
      selectedDate={selectedDate}
      title="Planner"
      activeTab="recipes"
      todayStr={todayStr}
      topBar={({ openSettings }) => (
        <LibraryHeading
          title="Meal Planner"
          selectedDate={selectedDate}
          openSettings={openSettings}
          userEmail={userEmail}
        />
      )}
    >
      <div className={styles.page}>
        <LibraryHubNav active="planner" selectedDate={selectedDate} />

        <div role="tablist" aria-label="Planner modes" className={styles.modes}>
          {plannerTabIds.map((id, index) => (
            <button
              key={id}
              type="button"
              role="tab"
              onClick={() => {
                setActiveMode(id);
                setCopyStatus(null);
              }}
              {...plannerTabProps(id, index, "planner-modes")}
            >
              {id === "templates" ? "Templates" : "Shopping"}
            </button>
          ))}
        </div>

        {activeMode === "templates" ? (
          <div {...plannerPanelProps("templates", "planner-modes")}>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.split}>
              <section>
                <div className={styles.heading}>
                  <h2>Day templates</h2>
                </div>
                {dayTemplates.length > 0 && (
                  <>
                    <p className={styles.meta}>Apply a template to plan meals for {formatShortDate(selectedDate)}.</p>
                    <input
                      type="search"
                      className="my-4"
                      value={templateSearch}
                      onChange={(event) => setTemplateSearch(event.target.value)}
                      placeholder="Search day templates"
                      aria-label="Search day templates"
                    />
                  </>
                )}
                {visibleDayTemplates.length === 0 ? (
                  <p className={styles.empty}>
                    {dayTemplates.length === 0 ? "No day templates yet." : "No day templates found."}
                  </p>
                ) : (
                  <div className={styles.list}>
                    {visibleDayTemplates.map((template) => (
                      <article key={template.id} className={styles.row}>
                        <div>
                          <h3>{template.label}</h3>
                          <p className={styles.meta}>
                            {template.itemCount} item{template.itemCount === 1 ? "" : "s"} · {template.totalMacros.caloriesKcal} kcal
                          </p>
                          <MacroLine {...template.totalMacros} />
                        </div>
                        <button
                          type="button"
                          disabled={isPending}
                          className={styles.primary}
                          onClick={() => applyTemplate(template.id)}
                        >
                          Apply
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
              <section>
                <div className={styles.heading}>
                  <h2>Save currently selected day</h2>
                </div>
                <p className={styles.meta}>{selectedDaySummary}</p>
                <form
                  className={`${styles.inline} mt-4`}
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!isPending && selectedDayEntryCount > 0) saveDateAsTemplate();
                  }}
                >
                  <input
                    type="text"
                    value={templateLabel}
                    onChange={(event) => setTemplateLabel(event.target.value)}
                    placeholder="Template name"
                    aria-label="Template name"
                  />
                  <button
                    type="submit"
                    disabled={isPending || selectedDayEntryCount === 0}
                    className={styles.secondary}
                  >
                    Save
                  </button>
                </form>
                {selectedDayEntryCount === 0 && (
                  <p className={styles.meta}>Log food for {formatShortDate(selectedDate)} to save a day template.</p>
                )}
                <div className={styles.counts}>
                  {templateTiles.map((tile) => (
                    <TransitionLink
                      key={tile.label}
                      href={tile.href}
                      aria-current={tile.active ? "page" : undefined}
                    >
                      {tile.label}
                      <span className={styles.count}>{tile.count} saved</span>
                    </TransitionLink>
                  ))}
                </div>
              </section>
            </div>
          </div>
        ) : (
          <div {...plannerPanelProps("shopping", "planner-modes")} className={styles.split}>
            <section>
              <div className={styles.heading}>
                <h2>Shopping List</h2>
                <button type="button" className={styles.secondary} onClick={copyShoppingList}>
                  {copyStatus === "Copied" ? "Copied" : "Copy list"}
                </button>
              </div>
              <p className={styles.meta}>Planned entries from {shoppingRangeLabel}</p>
              <div className={`${styles.dates} mt-4`}>
                <label>
                  <span className={styles.fieldName}>Start</span>
                  <input
                    type="date"
                    min={defaultShoppingStartDate}
                    max={defaultShoppingEndDate}
                    value={shoppingStartDate}
                    onChange={(event) => updateShoppingStartDate(event.target.value)}
                  />
                </label>
                <label>
                  <span className={styles.fieldName}>End</span>
                  <input
                    type="date"
                    min={defaultShoppingStartDate}
                    max={defaultShoppingEndDate}
                    value={shoppingEndDate}
                    onChange={(event) => updateShoppingEndDate(event.target.value)}
                  />
                </label>
              </div>
              {copyStatus === "Unable to copy" && (
                <p role="alert" className={styles.error}>Clipboard access is unavailable in this browser.</p>
              )}
            </section>
            <div key={`${effectiveShoppingStartDate}-${effectiveShoppingEndDate}`} className={styles.list}>
              {shoppingItems.length === 0 ? (
                <p className={styles.empty}>No planned items in this range.</p>
              ) : shoppingItems.map((item) => (
                <label key={`${item.label}-${item.unit}-${item.quantity}`} className={`${styles.row} ${styles.shoppingItem}`}>
                  <input type="checkbox" />
                  <span className="min-w-0 flex-1">
                    <span className={styles.name}>{item.label}</span>
                    <span className={`${styles.meta} block`}>{item.dates.map(formatShortDate).join(", ")}</span>
                    {item.notes.length > 0 && (
                      <span className={`${styles.meta} block`}>{item.notes.join(" | ")}</span>
                    )}
                  </span>
                  <span className={styles.value}>{formatShoppingQuantity(item.quantity)} {item.unit}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
