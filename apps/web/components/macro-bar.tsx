import type { MacroGoals, MacroNumbers } from "@macro-tracker/db";

import { formatMacroValue } from "@/lib/formatting";

import styles from "./macro-bar.module.css";

type MacroBarProps = {
  label: string;
  value: number;
  plannedValue?: number;
  unit: string;
  color: string;
  goal: number | null;
  /** Fallback visual maximum when no goal is set. */
  fallbackMax: number;
};

function MacroBar({
  label,
  value,
  plannedValue = 0,
  unit,
  color,
  goal,
  fallbackMax,
}: MacroBarProps) {
  // A valid API zero goal shows no target; like an unset goal it still
  // scales against the visual fallback so consumption remains visible.
  const hasGoal = goal !== null && goal > 0;
  const max = hasGoal ? goal : fallbackMax;
  const percentage = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const projectedValue = value + plannedValue;
  const projectedPercentage =
    max > 0 ? Math.min((projectedValue / max) * 100, 100) : 0;
  const hasPlannedValue = plannedValue > 0;
  const testIdPrefix = label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={styles.meter} data-macro={testIdPrefix}>
      <span className={styles.label} style={{ color }}>{label}</span>
      <span className={`${styles.value} tabular-nums`}>
        {formatMacroValue(value)}
        <small>{hasGoal ? ` / ${formatMacroValue(goal)}` : ""}{unit}</small>
      </span>
      <div aria-hidden="true" className={styles.track}>
        {hasPlannedValue ? (
          <div
            data-testid={`macro-bar-${testIdPrefix}-planned-fill`}
            style={{
              width: `${projectedPercentage}%`,
              backgroundColor: color,
              opacity: 0.28,
            }}
          />
        ) : null}
        {value > 0 ? (
          <div
            data-testid={`macro-bar-${testIdPrefix}-eaten-fill`}
            style={{ width: `${percentage}%`, backgroundColor: color }}
          />
        ) : null}
      </div>
      {hasPlannedValue && (
        <span className={styles.projected}>Projected {formatMacroValue(projectedValue)}{unit}</span>
      )}
    </div>
  );
}

/** Fallback visual ceilings when no goal is configured. */
const VISUAL_MAX = {
  calories: 2500,
  protein: 200,
  carbs: 350,
  fat: 120,
};

const MACRO_COLORS = {
  calories: "var(--color-bar-calories)",
  protein: "var(--color-bar-protein)",
  carbs: "var(--color-bar-carbs)",
  fat: "var(--color-bar-fat)",
};

const MACRO_BAR_CONFIG = [
  { field: "caloriesKcal" as const, label: "Calories", unit: " kcal", color: MACRO_COLORS.calories, fallbackMax: VISUAL_MAX.calories },
  { field: "proteinG" as const, label: "Protein", unit: "g", color: MACRO_COLORS.protein, fallbackMax: VISUAL_MAX.protein },
  { field: "carbsG" as const, label: "Carbs", unit: "g", color: MACRO_COLORS.carbs, fallbackMax: VISUAL_MAX.carbs },
  { field: "fatG" as const, label: "Fat", unit: "g", color: MACRO_COLORS.fat, fallbackMax: VISUAL_MAX.fat },
];

type MacroBarGroupProps = {
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesKcal: number;
  plannedTotals?: MacroNumbers | null;
  goals?: MacroGoals | null;
  dashboard?: boolean;
};

export function MacroBarGroup({
  proteinG,
  carbsG,
  fatG,
  caloriesKcal,
  plannedTotals,
  goals,
  dashboard = false,
}: MacroBarGroupProps) {
  const values = { caloriesKcal, proteinG, carbsG, fatG };
  // The dashboard dial already shows calories. Keep the extra bar for projections.
  const showCalories = !dashboard || (plannedTotals?.caloriesKcal ?? 0) > 0;
  return (
    <div className={dashboard ? styles.dashboard : styles.summary}>
      {MACRO_BAR_CONFIG.map(({ field, label, unit, color, fallbackMax }) => (
        (field !== "caloriesKcal" || showCalories) &&
        <MacroBar
          key={field}
          label={label}
          value={values[field]}
          plannedValue={plannedTotals?.[field] ?? 0}
          unit={unit}
          color={color}
          goal={goals?.[field] ?? null}
          fallbackMax={fallbackMax}
        />
      ))}
    </div>
  );
}
