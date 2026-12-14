"use client";

import type {
  MacroGoals,
  WeightEntryRecord,
  WeightPageData,
  WeightUnit,
} from "@macro-tracker/db";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  deleteWeightEntryAction,
  saveGoalsAction,
  saveWeightEntryAction,
  saveWeightGoalAction,
  updateWeightEntryAction,
} from "@/lib/actions";
import { formatShortDateWithYear } from "@/lib/formatting";
import {
  getPositiveOptionalFieldError,
  snapshotNumberValidity,
} from "@/lib/number-input-validity";
import { parsePositiveNumber, roundToTwoDecimals } from "@/lib/numbers";
import { convertWeight } from "@/lib/onboarding-weight";
import type { ProgressTab } from "@/lib/progress-tab";
import { useActionRunner } from "@/lib/use-action-runner";
import { buildWeightGoalProjection } from "@/lib/weight-trend";

import { ConfirmDeleteButton } from "./confirm-delete-button";
import { AppShell, SettingsButton } from "./app-shell";
import { useTabsKeyboard } from "./accessible-tabs";
import {
  MacroCalculatorPanel,
  formatMacroInputValue,
  type MacroTargetDraft,
} from "./macro-calculator-panel";
import { NumberInputField } from "./number-input-field";
import styles from "./pace-progress.module.css";

type ProgressShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  goals: MacroGoals;
  weightData: WeightPageData;
  initialTab: ProgressTab;
  weightUnit: WeightUnit;
  todayStr?: string;
};

// Weights are stored in kg; every display and input value passes through these two helpers.
function toDisplayWeight(weightKg: number, unit: WeightUnit) {
  return convertWeight(weightKg, "kg", unit);
}

function formatWeight(weightKg: number | null | undefined, unit: WeightUnit) {
  if (weightKg == null) return "-";
  return `${toDisplayWeight(weightKg, unit)} ${unit}`;
}

function toNullableNumber(value: string): number | null {
  // Locale-aware: "72,5" parses as 72.5. Empty stays null (explicit clear);
  // callers validate badInput/range first so invalid text never clears silently.
  return parsePositiveNumber(value);
}

function toInputString(value: number | null | undefined): string {
  return value != null ? String(value) : "";
}

// Exported for the UI-20 controlled-input regression test.
export function GoalsPanel({
  goals,
  initialWeightKg,
}: {
  goals: MacroGoals;
  initialWeightKg: number | null;
}) {
  const { run, isPending, error, setError, clearError } = useActionRunner();
  const [saved, setSaved] = useState(false);
  const [calories, setCalories] = useState(toInputString(goals.caloriesKcal));
  const [protein, setProtein] = useState(toInputString(goals.proteinG));
  const [carbs, setCarbs] = useState(toInputString(goals.carbsG));
  const [fat, setFat] = useState(toInputString(goals.fatG));
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
  const caloriesRef = useRef<HTMLInputElement>(null);
  const proteinRef = useRef<HTMLInputElement>(null);
  const carbsRef = useRef<HTMLInputElement>(null);
  const fatRef = useRef<HTMLInputElement>(null);

  function update(setter: (value: string) => void, field: string) {
    return (value: string) => {
      setter(value);
      setSaved(false);
      clearError();
      setInvalidFields((prev) => ({ ...prev, [field]: false }));
    };
  }

  function handleSave() {
    // UI-20: distinguish an explicitly empty optional field (saves null) from
    // invalid input (`-5`, incomplete `1e` with native badInput). Invalid input
    // blocks with a field error and makes no mutation call.
    const checks = [
      { label: "Calories", value: calories, ref: caloriesRef },
      { label: "Protein", value: protein, ref: proteinRef },
      { label: "Carbs", value: carbs, ref: carbsRef },
      { label: "Fat", value: fat, ref: fatRef },
    ] as const;

    for (const check of checks) {
      const fieldError = getPositiveOptionalFieldError(
        check.value,
        check.label,
        snapshotNumberValidity(check.ref.current),
      );
      if (fieldError) {
        setInvalidFields({ [check.label]: true });
        setError(fieldError);
        return;
      }
    }

    setInvalidFields({});
    run(
      () =>
        saveGoalsAction({
          caloriesKcal: toNullableNumber(calories),
          proteinG: toNullableNumber(protein),
          carbsG: toNullableNumber(carbs),
          fatG: toNullableNumber(fat),
        }),
      {
        fallbackError: "Unable to save goals.",
        refresh: true,
        clearErrorFirst: false,
        onSuccess: () => setSaved(true),
      },
    );
  }

  function handleApplyCalculatedTargets(targets: MacroTargetDraft) {
    setCalories(String(targets.caloriesKcal));
    setProtein(formatMacroInputValue(targets.proteinG));
    setCarbs(formatMacroInputValue(targets.carbsG));
    setFat(formatMacroInputValue(targets.fatG));
    setInvalidFields({});
    caloriesRef.current?.focus();
    setSaved(false);
    clearError();
  }

  function handleClear() {
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setInvalidFields({});
    setSaved(false);
    clearError();
  }

  return (
    <div className={styles.flow}>
      <div className={styles.columns}>
        <div className={styles.stack}>
          <section aria-label="Saved daily targets" className={styles.panel}>
            <p className={styles.caption}>Saved daily targets</p>
            <p className={styles.readout}>
              {goals.caloriesKcal ?? "—"} <small>kcal</small>
            </p>
            <div className={styles.macros}>
              {([
                ["Protein", goals.proteinG],
                ["Carbs", goals.carbsG],
                ["Fat", goals.fatG],
              ] as const).map(([label, amount]) => (
                <div key={label}>
                  <span className={styles.caption}>{label}</span>
                  <strong>{amount == null ? "—" : `${amount} g`}</strong>
                </div>
              ))}
            </div>
          </section>
          <a className={styles.secondary} href="#macro-calculator">
            Macro calculator <span aria-hidden="true">↓</span>
          </a>
        </div>

        <section className={styles.stack}>
          <h2 className={styles.heading}>Adjust targets</h2>
          <div className={styles.fields}>
            {[
              { label: "Calories", unit: "kcal", step: "1", value: calories, set: setCalories, ref: caloriesRef },
              { label: "Protein", unit: "g", step: "0.1", value: protein, set: setProtein, ref: proteinRef },
              { label: "Carbs", unit: "g", step: "0.1", value: carbs, set: setCarbs, ref: carbsRef },
              { label: "Fat", unit: "g", step: "0.1", value: fat, set: setFat, ref: fatRef },
            ].map(({ label, unit, step, value, set, ref }) => (
              <NumberInputField
                key={label}
                label={label}
                unit={unit}
                step={step}
                value={value}
                disabled={isPending}
                inputRef={ref}
                invalid={invalidFields[label]}
                onChange={update(set, label)}
              />
            ))}
          </div>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="button" disabled={isPending} onClick={handleClear} className={styles.secondary}>
              Clear
            </button>
            <button type="button" disabled={isPending} onClick={handleSave} className={styles.primary}>
              {isPending ? "Saving..." : saved ? "Saved!" : "Save goals"}
            </button>
          </div>
        </section>
      </div>
      <MacroCalculatorPanel
        disabled={isPending}
        initialWeightKg={initialWeightKg}
        onApplyTargets={handleApplyCalculatedTargets}
      />
    </div>
  );
}

function formatWeightChange(value: number | null, unit: WeightUnit) {
  if (value == null) return "-";
  // A delta converts linearly, so the same factor applies.
  const converted = toDisplayWeight(value, unit);
  return `${converted > 0 ? "+" : ""}${converted.toFixed(1)} ${unit}`;
}

function formatTrendLabel(value: WeightPageData["stats"]["trendDirection"]) {
  if (value === "up") return "Trending up";
  if (value === "down") return "Trending down";
  if (value === "stable") return "Stable";
  return "No trend yet";
}

const CHART_WIDTH = 320;
const CHART_HEIGHT = 128;
const CHART_PADDING_X = 18;
const CHART_PADDING_Y = 14;
const CHART_PLOT_WIDTH = CHART_WIDTH - CHART_PADDING_X * 2;
const CHART_PLOT_HEIGHT = CHART_HEIGHT - CHART_PADDING_Y * 2;

// Mirrors the backend limit so a long note fails in the field, not with an opaque server error.
const WEIGHT_NOTES_MAX_LENGTH = 500;

// Returns `null` when there is not enough history to draw a trend.
function buildWeightTrendGeometry(weightData: WeightPageData) {
  const entries = [...weightData.entries].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  if (entries.length < 2) {
    return null;
  }

  const minTime = new Date(entries[0]!.date).getTime();
  const maxTime = new Date(entries[entries.length - 1]!.date).getTime();

  // A single pass rather than `Math.min(...weights)`: a long history overflows the argument limit.
  let minWeight = Number.POSITIVE_INFINITY;
  let maxWeight = Number.NEGATIVE_INFINITY;
  for (const entry of entries) {
    if (entry.weightKg < minWeight) minWeight = entry.weightKg;
    if (entry.weightKg > maxWeight) maxWeight = entry.weightKg;
  }
  if (weightData.goalWeightKg != null) {
    minWeight = Math.min(minWeight, weightData.goalWeightKg);
    maxWeight = Math.max(maxWeight, weightData.goalWeightKg);
  }
  if (minWeight === maxWeight) {
    minWeight -= 0.5;
    maxWeight += 0.5;
  }

  const timeSpan = Math.max(1, maxTime - minTime);
  const weightSpan = Math.max(0.1, maxWeight - minWeight);

  // Placed once here; the polyline and the markers both read these back instead of re-deriving them.
  const points = entries.map((entry) => ({
    id: entry.id,
    entry,
    x:
      CHART_PADDING_X +
      ((new Date(entry.date).getTime() - minTime) / timeSpan) * CHART_PLOT_WIDTH,
    y:
      CHART_PADDING_Y +
      ((maxWeight - entry.weightKg) / weightSpan) * CHART_PLOT_HEIGHT,
  }));

  // Averaging y coordinates is equivalent to averaging kilograms on this linear scale.
  const movingAverage = points.slice(2).map((point, index) => {
    const y = (points[index]!.y + points[index + 1]!.y + point.y) / 3;
    return `${point.x.toFixed(1)},${y.toFixed(1)}`;
  });

  return {
    points,
    movingAverage: movingAverage.length > 1 ? movingAverage.join(" ") : null,
    polyline: points
      .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
      .join(" "),
    goalY:
      weightData.goalWeightKg != null
        ? CHART_PADDING_Y +
          ((maxWeight - weightData.goalWeightKg) / weightSpan) *
            CHART_PLOT_HEIGHT
        : null,
  };
}

function WeightTrendChart({
  weightData,
  unit,
}: {
  weightData: WeightPageData;
  unit: WeightUnit;
}) {
  const geometry = useMemo(
    () => buildWeightTrendGeometry(weightData),
    [weightData],
  );

  if (!geometry) {
    return (
      <div className={styles.note}>
        Log two entries to draw a trend.
      </div>
    );
  }

  const { points, movingAverage, polyline, goalY } = geometry;
  // A bare "Weight trend chart" label tells a screen reader nothing; summarise the series instead.
  const first = points[0]?.entry;
  const last = points[points.length - 1]?.entry;
  const chartLabel = [
    `Weight trend over ${points.length} entries`,
    first && last
      ? `from ${formatWeight(first.weightKg, unit)} on ${formatShortDateWithYear(first.date)} to ${formatWeight(last.weightKg, unit)} on ${formatShortDateWithYear(last.date)}`
      : null,
    weightData.goalWeightKg != null
      ? `goal ${formatWeight(weightData.goalWeightKg, unit)}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        role="img"
        aria-label={chartLabel}
        className="block w-full"
      >
        {[0, 1, 2].map((line) => {
          const y = CHART_PADDING_Y + (CHART_PLOT_HEIGHT / 2) * line;
          return (
            <line
              key={line}
              x1={CHART_PADDING_X}
              y1={y}
              x2={CHART_WIDTH - CHART_PADDING_X}
              y2={y}
              stroke="var(--color-border)"
              strokeWidth="1"
            />
          );
        })}
        {goalY != null ? (
          <line
            x1={CHART_PADDING_X}
            y1={goalY}
            x2={CHART_WIDTH - CHART_PADDING_X}
            y2={goalY}
            stroke="var(--color-success)"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
        ) : null}
        <polyline
          points={polyline}
          fill="none"
          stroke={movingAverage ? "var(--color-muted)" : "var(--color-accent)"}
          strokeWidth={movingAverage ? 1 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {movingAverage && (
          <polyline
            points={movingAverage}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {points.map((point) => (
          <circle
            key={point.id}
            cx={point.x}
            cy={point.y}
            r={points.length > 45 ? 1.4 : 2.5}
            fill="var(--color-ink)"
          >
            <title>{formatShortDateWithYear(point.entry.date)} · {formatWeight(point.entry.weightKg, unit)}</title>
          </circle>
        ))}
      </svg>
      <div className={styles.axis}>
        {first && <span>{formatShortDateWithYear(first.date)}</span>}
        {last && <span>{formatShortDateWithYear(last.date)}</span>}
      </div>
      {movingAverage && <p className={styles.key}>3-reading average</p>}
    </div>
  );
}

function WeightPanel({
  selectedDate,
  weightData,
  unit,
}: {
  selectedDate: string;
  weightData: WeightPageData;
  unit: WeightUnit;
}) {
  const { run, isPending, error, setError, clearError } = useActionRunner();
  const [formDate, setFormDate] = useState(selectedDate);
  const [weightKg, setWeightKg] = useState("");
  const [bodyFatPct, setBodyFatPct] = useState("");
  const [notes, setNotes] = useState("");
  const [editingEntry, setEditingEntry] = useState<WeightEntryRecord | null>(null);
  const [goalWeightDisplay, setGoalWeightDisplay] = useState(
    weightData.goalWeightKg != null
      ? String(toDisplayWeight(weightData.goalWeightKg, unit))
      : "",
  );
  const [goalSaved, setGoalSaved] = useState(false);

  useEffect(() => {
    setFormDate(selectedDate);
  }, [selectedDate]);

  function resetEntryForm() {
    setFormDate(selectedDate);
    setWeightKg("");
    setBodyFatPct("");
    setNotes("");
    setEditingEntry(null);
    clearError();
  }

  function handleStartEdit(entry: WeightEntryRecord) {
    setFormDate(entry.date);
    setWeightKg(String(toDisplayWeight(entry.weightKg, unit)));
    setBodyFatPct(entry.bodyFatPct != null ? String(entry.bodyFatPct) : "");
    setNotes(entry.notes ?? "");
    setEditingEntry(entry);
    clearError();

    if (typeof window !== "undefined") {
      requestAnimationFrame(() => {
        const form = document.getElementById("weight-entry-form");
        form?.focus({ preventScroll: true });
        form?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
          block: "center",
        });
      });
    }
  }

  function handleSaveEntry() {
    const parsedWeight = Number(weightKg);
    const parsedBodyFat = bodyFatPct.trim() ? Number(bodyFatPct) : null;

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setError("Enter a valid weight.");
      return;
    }
    if (
      parsedBodyFat != null &&
      (!Number.isFinite(parsedBodyFat) || parsedBodyFat < 0 || parsedBodyFat > 100)
    ) {
      setError("Body fat must be between 0 and 100.");
      return;
    }

    run(
      () => {
        const entryInput = {
          date: formDate,
          weightKg: convertWeight(parsedWeight, unit, "kg"),
          bodyFatPct: parsedBodyFat,
          notes: notes.trim() || null,
        };
        return editingEntry
          ? updateWeightEntryAction({ id: editingEntry.id, ...entryInput })
          : saveWeightEntryAction(entryInput);
      },
      {
        fallbackError: "Unable to save weight.",
        refresh: true,
        onSuccess: () => resetEntryForm(),
      },
    );
  }

  function handleSaveGoal() {
    const parsedGoal = goalWeightDisplay.trim() ? Number(goalWeightDisplay) : null;
    if (parsedGoal != null && (!Number.isFinite(parsedGoal) || parsedGoal <= 0)) {
      setError("Enter a valid goal weight.");
      return;
    }

    run(
      () =>
        saveWeightGoalAction({
          goalWeightKg: parsedGoal == null ? null : convertWeight(parsedGoal, unit, "kg"),
        }),
      {
        fallbackError: "Unable to save goal weight.",
        refresh: true,
        onSuccess: () => setGoalSaved(true),
      },
    );
  }

  function handleDeleteEntry(entryId: string) {
    run(() => deleteWeightEntryAction({ id: entryId }), {
      fallbackError: "Unable to delete entry.",
      refresh: true,
      clearErrorFirst: false,
      onSuccess: () => {
        if (editingEntry?.id === entryId) {
          resetEntryForm();
        }
      },
    });
  }

  const { stats, entries } = weightData;
  const projection = buildWeightGoalProjection(weightData, selectedDate);
  const estimatedGoalLabel = projection.estimatedGoalDate
    ? formatShortDateWithYear(projection.estimatedGoalDate)
    : "-";

  // The chart and history include later entries. The readout follows the selected day.
  const recent = entries.filter((entry) => entry.date <= selectedDate).slice(-3);
  const latest = recent.at(-1);
  const average = recent.length === 3
    ? roundToTwoDecimals(recent.reduce((sum, entry) => sum + entry.weightKg, 0) / 3)
    : null;

  return (
    <div className={styles.columns}>
      <div className={styles.flow}>
        {entries.length > 0 && (
          <section className={styles.stack}>
            <div className={styles.between}>
              <h2 className={styles.heading}>Latest weight</h2>
              <a className={styles.jump} href="#weight-entry-form">
                {editingEntry ? "Edit entry" : "+ Weigh in"}
              </a>
            </div>
            <div className={styles.between}>
              <div>
                <p className={styles.readout}>
                  {stats.currentWeight == null ? "—" : toDisplayWeight(stats.currentWeight, unit)}{" "}
                  <small>{unit}</small>
                </p>
                <p className={styles.note}>
                  {latest
                    ? formatShortDateWithYear(latest.date)
                    : `No entries by ${formatShortDateWithYear(selectedDate)}`}
                </p>
              </div>
              <div>
                <span className={styles.caption}>Body fat</span>
                <strong className="block text-xl">
                  {latest?.bodyFatPct == null ? "—" : `${latest.bodyFatPct}%`}
                </strong>
              </div>
            </div>
            <div>
              {average != null && (
                <div className={styles.line}>
                  <span>3-reading average</span>
                  <strong>{formatWeight(average, unit)}</strong>
                </div>
              )}
              <div className={styles.line}>
                <span>Change · 7 days</span>
                <strong>{formatWeightChange(stats.weekChange, unit)}</strong>
              </div>
              <div className={styles.line}>
                <span>Change · 30 days</span>
                <strong>{formatWeightChange(stats.monthChange, unit)}</strong>
              </div>
            </div>
            <div className={styles.between}>
              <span className={styles.caption}>{formatTrendLabel(stats.trendDirection)}</span>
              {weightData.goalWeightKg != null && (
                <span className="text-sm text-[var(--color-success)]">
                  Goal {formatWeight(weightData.goalWeightKg, unit)}
                </span>
              )}
            </div>
            <WeightTrendChart weightData={weightData} unit={unit} />
          </section>
        )}

        <section id="weight-entry-form" tabIndex={-1} className={styles.stack}>
          <div className={styles.between}>
            <h2 className={styles.heading}>
              {editingEntry ? "Edit Entry" : "New entry"}
            </h2>
            {editingEntry ? (
              <button
                type="button"
                disabled={isPending}
                onClick={resetEntryForm}
                className={styles.jump}
              >
                Cancel edit
              </button>
            ) : null}
          </div>
          <div className={`${styles.fields} ${styles.entry}`}>
            <label>
              <span className={styles.caption}>Date</span>
              <input
                type="date"
                value={formDate}
                onChange={(event) => setFormDate(event.target.value)}
              />
            </label>
            <label>
              <span className={styles.caption}>Weight ({unit})</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={weightKg}
                onChange={(event) => setWeightKg(event.target.value)}
              />
            </label>
            <label>
              <span className={styles.caption}>Body fat %</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={bodyFatPct}
                onChange={(event) => setBodyFatPct(event.target.value)}
              />
            </label>
            <label>
              <span className={styles.caption}>Notes</span>
              <input
                type="text"
                value={notes}
                maxLength={WEIGHT_NOTES_MAX_LENGTH}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={handleSaveEntry}
            className={styles.primary}
          >
            {isPending ? "Saving..." : editingEntry ? "Update entry" : "Save entry"}
          </button>
        </section>

        <section className={styles.stack}>
          <h2 className={styles.heading}>
            Goal Weight
          </h2>
          <div className={styles.goalForm}>
            <label className="min-w-0 flex-1">
              <span className={styles.caption}>Target ({unit})</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={goalWeightDisplay}
                onChange={(event) => {
                  setGoalWeightDisplay(event.target.value);
                  setGoalSaved(false);
                }}
              />
            </label>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSaveGoal}
              className={styles.primary}
            >
              {goalSaved ? "Saved!" : "Save"}
            </button>
          </div>
        </section>

        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>

      <div className={styles.flow}>
        <section className={styles.stack}>
          <h2 className={styles.heading}>Projection</h2>
          <p className={styles.note}>{projection.message}</p>
          <div>
            <div className={styles.line}>
              <span>Goal delta</span>
              <strong>{formatWeightChange(projection.goalDeltaKg, unit)}</strong>
            </div>
            <div className={styles.line}>
              <span>Recent pace</span>
              <strong>{projection.weeklyRateKg == null
                ? "—"
                : `${formatWeightChange(projection.weeklyRateKg, unit)}/wk`}</strong>
            </div>
            <div className={styles.line}>
              <span>Estimated goal date</span>
              <strong>{estimatedGoalLabel}</strong>
            </div>
          </div>
        </section>
        <section>
          <h2 className={styles.heading}>
            History
          </h2>
          {entries.length === 0 ? (
            <div className="py-4">
              <p className="text-sm text-[var(--color-muted)]">No weight entries yet.</p>
            </div>
          ) : (
            <div className={styles.history}>
              {[...entries].reverse().map((entry) => (
                <div
                  key={entry.id}
                  className={styles.line}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      {formatWeight(entry.weightKg, unit)}
                      {entry.bodyFatPct != null ? (
                        <span className="ml-3 text-xs font-normal text-[var(--color-muted)]">
                          {entry.bodyFatPct}% bf
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      {formatShortDateWithYear(entry.date)}
                      {entry.notes ? ` - ${entry.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStartEdit(entry)}
                      className={`flex h-11 w-11 items-center justify-center rounded-lg transition ${
                        editingEntry?.id === entry.id
                          ? "bg-[var(--color-accent)]/15 text-[var(--color-accent)]"
                          : "text-[var(--color-muted)] hover:text-[var(--color-accent)]"
                      } disabled:opacity-50`}
                      aria-label={`Edit entry from ${formatShortDateWithYear(entry.date)}`}
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9.5 2.5l2 2L4 12H2v-2L9.5 2.5z" />
                      </svg>
                    </button>
                    <ConfirmDeleteButton
                      disabled={isPending}
                      onConfirm={() => handleDeleteEntry(entry.id)}
                      ariaLabel="Delete entry"
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:text-[var(--color-danger)]"
                    >
                      <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                        <line x1="3" y1="3" x2="12" y2="12" />
                        <line x1="12" y1="3" x2="3" y2="12" />
                      </svg>
                    </ConfirmDeleteButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function ProgressShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  goals,
  weightData,
  initialTab,
  weightUnit,
  todayStr,
}: ProgressShellProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProgressTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  function handleTabChange(nextTab: ProgressTab) {
    setActiveTab(nextTab);
    router.replace(`/progress?date=${selectedDate}&tab=${nextTab}`, {
      scroll: false,
    });
  }

  const progressTabIds = ["goals", "weight"] as const;
  const { tabProps: progressTabProps, panelProps: progressPanelProps } =
    useTabsKeyboard(progressTabIds, activeTab, handleTabChange);

  return (
    <AppShell
      userEmail={userEmail}
      canAccessAdmin={canAccessAdmin}
      selectedDate={selectedDate}
      title="Goals & Weight"
      activeTab="progress"
      todayStr={todayStr}
      topBar={({ openSettings }) => (
        <>
          <div className={styles.header}>
            <div className={styles.title}>
              <span className={styles.caption}>Progress</span>
              <h1>{activeTab === "goals" ? "Daily Goals" : "Log Weight"}</h1>
            </div>
            <SettingsButton onClick={openSettings} email={userEmail} />
          </div>
          <div role="tablist" aria-label="Progress views" className={styles.tabs}>
            {progressTabIds.map((id, index) => (
              <button
                key={id}
                type="button"
                role="tab"
                onClick={() => handleTabChange(id)}
                {...progressTabProps(id, index, "progress-views")}
              >
                {id === "goals" ? "Goals" : "Weight"}
              </button>
            ))}
          </div>
        </>
      )}
    >
      {activeTab === "goals" ? (
        <div {...progressPanelProps("goals", "progress-views")}>
          <GoalsPanel goals={goals} initialWeightKg={weightData.stats.currentWeight} />
        </div>
      ) : (
        <div {...progressPanelProps("weight", "progress-views")}>
          <WeightPanel selectedDate={selectedDate} weightData={weightData} unit={weightUnit} />
        </div>
      )}
    </AppShell>
  );
}
