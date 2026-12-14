"use client";

import type { MacroGoals, StatsPageData } from "@macro-tracker/db";
import { useState } from "react";
import styles from "./pace-progress.module.css";

import { formatShortDate } from "@/lib/formatting";
import { useTabsKeyboard } from "./accessible-tabs";
import { buildWeeklyInsights, type WeeklyInsightTone } from "@/lib/weekly-insights";

type MacroField = "caloriesKcal" | "proteinG" | "carbsG" | "fatG";

type MacroMeta = {
  field: MacroField;
  label: string;
  unit: string;
  color: string;
};

const MACRO_META: Record<MacroField, MacroMeta> = {
  caloriesKcal: {
    field: "caloriesKcal",
    label: "Calories",
    unit: "kcal",
    color: "var(--color-bar-calories)",
  },
  proteinG: {
    field: "proteinG",
    label: "Protein",
    unit: "g",
    color: "var(--color-bar-protein)",
  },
  carbsG: {
    field: "carbsG",
    label: "Carbs",
    unit: "g",
    color: "var(--color-bar-carbs)",
  },
  fatG: {
    field: "fatG",
    label: "Fat",
    unit: "g",
    color: "var(--color-bar-fat)",
  },
};

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <span className={styles.caption}>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

function insightValueClass(tone: WeeklyInsightTone) {
  if (tone === "good") return "text-[var(--color-success)]";
  if (tone === "warning") return "text-[var(--color-danger)]";
  return "text-[var(--color-accent)]";
}

function MacroTrendChart({
  data,
  goal,
  field,
  unit,
  color,
}: {
  data: StatsPageData["allDailyTotals"];
  goal: number | null;
  field: MacroField;
  unit: string;
  color: string;
}) {
  const last30 = data.slice(-30);
  if (last30.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[var(--color-muted)]">No data yet.</p>
    );
  }

  const projectedValues = last30.map((d) => d[field] + d.plannedTotals[field]);
  const maxVal = Math.max(...projectedValues, goal ?? 0, field === "caloriesKcal" ? 100 : 10);
  const barW = 8;
  const gap = 3;
  const chartH = 72;
  const totalW = last30.length * (barW + gap) - gap;
  const plannedReferenceDay = [...last30]
    .reverse()
    .find((day) => day.plannedTotals[field] > 0);
  const formatMacroValue = (value: number) => {
    if (field === "caloriesKcal") return String(Math.round(value));
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  };

  return (
    <div>
      <div className="min-w-0">
        <svg
          width="100%"
          height={chartH + 4}
          viewBox={`0 0 ${totalW} ${chartH + 4}`}
          preserveAspectRatio="none"
          className="block h-32 w-full"
          role="img"
          aria-label={last30.map((day) =>
            `${formatShortDate(day.date)}: ${formatMacroValue(day[field])} ${unit} eaten, ${formatMacroValue(day.plannedTotals[field])} ${unit} planned`
          ).join(". ")}
        >
          {last30.map((d, i) => {
            const value = d[field];
            const plannedValue = d.plannedTotals[field];
            const projectedValue = value + plannedValue;
            const eatenBarH = value > 0 ? Math.max(2, (value / maxVal) * chartH) : 0;
            const projectedBarH = projectedValue > 0 ? Math.max(2, (projectedValue / maxVal) * chartH) : 0;
            const x = i * (barW + gap);
            const projectedY = chartH - projectedBarH;
            const eatenY = chartH - eatenBarH;
            const hitGoal = goal != null && goal > 0 && value >= goal * 0.9;
            const title = `${formatShortDate(d.date)}: ${formatMacroValue(value)} ${unit} eaten${
              plannedValue > 0
                ? `, ${formatMacroValue(projectedValue)} ${unit} after planned meals`
                : ""
            }`;
            return (
              <g key={d.date}>
                {plannedValue > 0 ? (
                  <rect
                    x={x}
                    y={projectedY}
                    width={barW}
                    height={projectedBarH}
                    fill={color}
                    opacity="0.28"
                  >
                    <title>{title}</title>
                  </rect>
                ) : null}
                {value > 0 ? (
                  <rect
                    x={x}
                    y={eatenY}
                    width={barW}
                    height={eatenBarH}
                    fill={color}
                    opacity="0.85"
                  >
                    <title>{title}</title>
                  </rect>
                ) : null}
                {hitGoal && (
                  <rect x={x} y={chartH + 1} width={barW} height={2} fill="var(--color-ink)" />
                )}
              </g>
            );
          })}
          {goal != null && goal > 0 && (
            <line
              x1={0}
              y1={chartH - (goal / maxVal) * chartH}
              x2={totalW}
              y2={chartH - (goal / maxVal) * chartH}
              stroke="var(--color-ink)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <div className="mt-1 flex justify-between text-xs text-[var(--color-muted)]">
          <span>{last30[0] ? formatShortDate(last30[0].date) : ""}</span>
          <span>{last30[last30.length - 1] ? formatShortDate(last30[last30.length - 1].date) : ""}</span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--color-muted)]">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: color, opacity: 0.85 }} />
          Eaten
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ backgroundColor: color, opacity: 0.28 }} />
          Planned
        </span>
        {goal != null && goal > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-3 bg-[var(--color-ink)]" />
            ≥90% of goal
          </span>
        )}
        {goal && goal > 0 ? (
          <span className="ml-auto">
            Goal: {goal} {unit}
          </span>
        ) : null}
      </div>
      {plannedReferenceDay ? (
        <p className="mt-2 text-xs text-[var(--color-muted)]">
          Projected {formatShortDate(plannedReferenceDay.date)}:{" "}
          <span className="font-semibold text-[var(--color-ink)]">
            {formatMacroValue(plannedReferenceDay[field] + plannedReferenceDay.plannedTotals[field])} {unit}
          </span>{" "}
          after planned meals ({formatMacroValue(plannedReferenceDay[field])} eaten +{" "}
          {formatMacroValue(plannedReferenceDay.plannedTotals[field])} planned).
        </p>
      ) : null}
    </div>
  );
}

export type MacroShareAllocation = {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
};

// Largest-remainder allocation: every share is a floored exact percentage
// and leftover points go to the largest fractions (protein, then carbs,
// then fat on ties), so shares are always nonnegative and sum to 100.
// Independent rounding with fat-as-remainder could show -1% (and clamping
// fat alone still leaves 101%).
export function allocateMacroShares(
  proteinG: number,
  carbsG: number,
  fatG: number,
): MacroShareAllocation {
  const calories = [proteinG * 4, carbsG * 4, fatG * 9];
  const total = calories[0]! + calories[1]! + calories[2]!;
  if (total <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  }

  const exact = calories.map((value) => (value / total) * 100);
  const floored = exact.map((value) => Math.floor(value));
  let remainder = 100 - (floored[0]! + floored[1]! + floored[2]!);
  const order = [0, 1, 2].sort((a, b) => {
    const delta = exact[b]! - exact[a]! - (floored[b]! - floored[a]!);
    if (delta !== 0) return delta;
    return a - b;
  });
  for (const index of order) {
    if (remainder <= 0) break;
    floored[index] += 1;
    remainder -= 1;
  }

  return {
    proteinPct: floored[0]!,
    carbsPct: floored[1]!,
    fatPct: floored[2]!,
  };
}

function MacroSplitBar({
  proteinG,
  carbsG,
  fatG,
}: {
  proteinG: number;
  carbsG: number;
  fatG: number;
}) {
  // Convert to calories for split (protein=4, carbs=4, fat=9)
  const total = proteinG * 4 + carbsG * 4 + fatG * 9;

  if (total === 0) {
    return <p className="text-sm text-[var(--color-muted)]">No data yet.</p>;
  }

  const { proteinPct: pPct, carbsPct: cPct, fatPct: fPct } =
    allocateMacroShares(proteinG, carbsG, fatG);
  const segments = [
    { pct: pPct, colorVar: "var(--color-bar-protein)", label: "Protein" },
    { pct: cPct, colorVar: "var(--color-bar-carbs)", label: "Carbs" },
    { pct: fPct, colorVar: "var(--color-bar-fat)", label: "Fat" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex h-3 w-full overflow-hidden gap-0.5">
        {segments.map(({ pct, colorVar }) => (
          <div key={colorVar} style={{ width: `${pct}%`, backgroundColor: colorVar }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-xs font-semibold">
        {segments.map(({ pct, colorVar, label }) => (
          <span key={label} style={{ color: colorVar }}>{label} {pct}%</span>
        ))}
      </div>
    </div>
  );
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function StatsPanels({
  statsData,
  goals,
}: {
  statsData: StatsPageData;
  goals: MacroGoals;
}) {
  const { allDailyTotals, totalDaysTracked, currentStreak, longestStreak,
    totalProteinG, totalCarbsG, totalFatG, totalCaloriesKcal,
    bestCalorieDay, topLabels } = statsData;

  const [selectedMacro, setSelectedMacro] = useState<MacroField>("caloriesKcal");
  const macroMeta = MACRO_META[selectedMacro];
  const goalForMacro = goals[selectedMacro];
  const macroTabIds = Object.keys(MACRO_META) as MacroField[];
  const { tabProps: macroTabProps, panelProps: macroPanelProps } =
    useTabsKeyboard(macroTabIds, selectedMacro, setSelectedMacro);
  const weeklyInsights = buildWeeklyInsights(statsData, goals);

  if (totalDaysTracked === 0 && allDailyTotals.length === 0) {
    return (
      <section className={styles.panel}>
        <h3 className={styles.heading}>No stats yet</h3>
        <p className={`mt-2 ${styles.note}`}>
          Log a meal to start tracking calories, macros and streaks.
        </p>
      </section>
    );
  }

  const avgCalories = totalDaysTracked > 0
    ? Math.round(totalCaloriesKcal / totalDaysTracked)
    : 0;

  const avgProtein = totalDaysTracked > 0
    ? Math.round(totalProteinG / totalDaysTracked)
    : 0;

  return (
    <div className={styles.columns}>
      <div className={styles.flow}>
        <section>
          <h3 className={styles.heading}>
            Overview
          </h3>
          <div className={`mt-4 ${styles.metrics}`}>
            <StatCard
              label="Days Tracked"
              value={String(totalDaysTracked)}
              sub={totalDaysTracked === 1 ? "day" : "days total"}
            />
            <StatCard
              label="Current Streak"
              value={`${currentStreak} d`}
              sub={`Best: ${longestStreak} days`}
            />
            <StatCard
              label="Avg Calories"
              value={`${avgCalories}`}
              sub="kcal per day"
            />
            <StatCard
              label="Avg Protein"
              value={`${avgProtein}g`}
              sub="per day"
            />
          </div>
        </section>

        <section>
          <div className="mb-3">
            <h3 className={styles.heading}>
              This Week
            </h3>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Patterns in your recent logs
            </p>
          </div>
          <div>
            {weeklyInsights.map((insight) => (
              <article key={insight.id} className={styles.insight}>
                <p className={styles.caption}>{insight.title}</p>
                <strong className={insightValueClass(insight.tone)}>{insight.value}</strong>
                <p className={styles.note}>{insight.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-4">
            <h3 className={styles.heading}>
              Goal Adherence
            </h3>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Eaten entries only</p>
          </div>
          <div className={`mt-4 ${styles.metrics}`}>
            <StatCard
              label="Calorie Hit Rate"
              value={
                statsData.goalHitRates.days30.caloriesKcal != null
                  ? `${statsData.goalHitRates.days30.caloriesKcal}%`
                  : "—"
              }
              sub="last 30 logged days"
            />
            <StatCard
              label="Consistency"
              value={
                statsData.macroConsistency.score != null
                  ? `${statsData.macroConsistency.score}%`
                  : "—"
              }
              sub={
                statsData.macroConsistency.calorieAvgAbsoluteDeviation != null
                  ? `${statsData.macroConsistency.calorieAvgAbsoluteDeviation} kcal avg dev`
                  : "set a calorie goal"
              }
            />
            <StatCard
              label="Protein / kg"
              value={
                statsData.proteinPerKg != null
                  ? `${statsData.proteinPerKg}g`
                  : "—"
              }
              sub="uses latest weight"
            />
            <StatCard
              label="Energy Balance"
              value={
                statsData.estimatedEnergyBalance.averageDailyDeltaKcal != null
                  ? `${statsData.estimatedEnergyBalance.averageDailyDeltaKcal > 0 ? "+" : ""}${statsData.estimatedEnergyBalance.averageDailyDeltaKcal}`
                  : "—"
              }
              sub="kcal/day vs goal"
            />
          </div>
        </section>

        <section>
          <h3 className={styles.heading}>
            Planning
          </h3>
          <div className={styles.line}>
            <span>Planned</span>
            <strong>{statsData.plannedAdherence.plannedCount}</strong>
          </div>
          <div className={styles.line}>
            <span>Eaten</span>
            <strong>{statsData.plannedAdherence.eatenCount}</strong>
          </div>
          <div className={styles.line}>
            <span>Skipped</span>
            <strong>{statsData.plannedAdherence.skippedCount}</strong>
          </div>
        </section>
      </div>
      <div className={styles.flow}>

        <section>
          <div className="mb-4">
            <h3 className={styles.heading}>
              {macroMeta.label} Trend
            </h3>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Last 30 days with eaten or planned entries</p>
          </div>

          <div
            role="tablist"
            aria-label="Macro"
            className={styles.tabs}
          >
            {macroTabIds.map((macro, index) => {
              const meta = MACRO_META[macro];
              const isActive = macro === selectedMacro;
              return (
                <button
                  key={macro}
                  type="button"
                  role="tab"
                  onClick={() => setSelectedMacro(macro)}
                  {...macroTabProps(macro, index, "stats-macro")}
                  style={isActive ? { color: meta.color } : undefined}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div {...macroPanelProps(selectedMacro, "stats-macro")}>
            <MacroTrendChart
              data={allDailyTotals}
              goal={goalForMacro}
              field={selectedMacro}
              unit={macroMeta.unit}
              color={macroMeta.color}
            />
          </div>
        </section>

        <section>
          <div className="mb-4">
            <h3 className={styles.heading}>
              Average Macro Split
            </h3>
            <p className="mt-1 text-xs text-[var(--color-muted)]">Based on all tracked days</p>
          </div>
          <MacroSplitBar
            proteinG={totalDaysTracked > 0 ? totalProteinG / totalDaysTracked : 0}
            carbsG={totalDaysTracked > 0 ? totalCarbsG / totalDaysTracked : 0}
            fatG={totalDaysTracked > 0 ? totalFatG / totalDaysTracked : 0}
          />
        </section>

        <section>
          <h3 className={styles.heading}>
            All-Time Totals
          </h3>
          <div>
            {[
              { label: "Calories", value: formatNumber(totalCaloriesKcal), unit: "kcal", color: "var(--color-bar-calories)" },
              { label: "Protein", value: formatNumber(totalProteinG), unit: "g", color: "var(--color-bar-protein)" },
              { label: "Carbs", value: formatNumber(totalCarbsG), unit: "g", color: "var(--color-bar-carbs)" },
              { label: "Fat", value: formatNumber(totalFatG), unit: "g", color: "var(--color-bar-fat)" },
            ].map(({ label, value, unit, color }) => (
              <div key={label} className={styles.line}>
                <span className="text-sm font-semibold text-[var(--color-ink)]">{label}</span>
                <span className="tabular-nums text-sm font-bold" style={{ color }}>
                  {value}
                  <span className="ml-0.5 text-xs font-medium text-[var(--color-muted)]">{unit}</span>
                </span>
              </div>
            ))}
          </div>
          {bestCalorieDay && (
            <div className="mt-4">
              <p className="text-xs text-[var(--color-muted)]">
                Best calorie day:{" "}
                <span className="font-semibold text-[var(--color-ink)]">
                  {formatShortDate(bestCalorieDay.date)} — {bestCalorieDay.caloriesKcal} kcal
                </span>
              </p>
            </div>
          )}
        </section>

        {topLabels.length > 0 && (
          <section>
            <h3 className={styles.heading}>
              Most Logged Foods
            </h3>
            <div className="mt-2">
              {topLabels.map((item, index) => (
                <div key={item.label} className={styles.line}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={styles.caption}>{String(index + 1).padStart(2, "0")}</span>
                    <span className="text-sm font-semibold text-[var(--color-ink)]">
                      {item.label}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[var(--color-muted)]">
                    {item.count}×
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
