import type { MacroGoals, PeriodAverage, StatsPageData } from "@macro-tracker/db";
import { eachDayOfInterval, format, parseISO } from "date-fns";
import { useState } from "react";

import { formatPeriodRange, formatShortDate } from "@/lib/formatting";
import styles from "./pace-progress.module.css";

type SummaryCardProps = {
  periods: PeriodAverage[];
  dailyTotals: StatsPageData["allDailyTotals"];
  goal: MacroGoals["caloriesKcal"];
};

export function SummaryCard({ periods, dailyTotals, goal }: SummaryCardProps) {
  const [selected, setSelected] = useState<PeriodAverage["label"]>("rolling7");
  const period = periods.find((item) => item.label === selected) ?? periods[0];
  if (!period) return null;

  const totals = new Map(
    dailyTotals
      .filter((day) => day.date >= period.startDate && day.date <= period.endDate)
      .map((day) => [day.date, day.caloriesKcal]),
  );
  const days = eachDayOfInterval({
    start: parseISO(period.startDate),
    end: parseISO(period.endDate),
  }).map((day) => format(day, "yyyy-MM-dd"));
  const peak = Math.max(...totals.values(), goal ?? 0, 1);
  const delta = goal == null ? null : Math.round(period.averages.caloriesKcal - goal);

  return (
    <section aria-label="Average calories" className={styles.stack}>
      <div className={styles.periods}>
        {periods.map((item) => (
          <h2 key={item.label}>
            <button
              type="button"
              aria-pressed={period.label === item.label}
              aria-controls="period-breakdown"
              onClick={() => setSelected(item.label)}
            >
              <span className={styles.caption}>
                {item.label === "rolling7" ? "Last 7 Days" : "Last 30 Days"}
              </span>
              <strong>{Math.round(item.averages.caloriesKcal).toLocaleString("en-US")}</strong>
              <span>kcal / day</span>
            </button>
          </h2>
        ))}
      </div>
      <div id="period-breakdown">
        <div className={styles.bars} role="img" aria-label="Daily calories eaten">
          {days.map((date) => {
            const value = totals.get(date);
            const label = value ? `${Math.round(value)} kcal` : "No calories logged";
            return (
              <span
                key={date}
                title={`${formatShortDate(date)} · ${label}`}
                style={{ height: `${((value ?? 0) / peak) * 100}%` }}
                data-empty={!value}
              />
            );
          })}
          {goal != null && goal > 0 && (
            <i style={{ bottom: `${(goal / peak) * 100}%` }} />
          )}
        </div>
        <div aria-live="polite">
          <p className={styles.note}>
            {formatPeriodRange(period.startDate, period.endDate)}
            {" · "}
            {period.loggedDays} {period.loggedDays === 1 ? "day" : "days"} logged
          </p>
          {delta != null && (
            <div className={styles.line}>
              <span>Average vs goal</span>
              <strong>{delta > 0 ? "+" : ""}{delta} kcal</strong>
            </div>
          )}
        </div>
        <details className={styles.days}>
          <summary>Daily calories</summary>
          {days.map((date) => {
            const value = totals.get(date);
            return (
              <div className={styles.line} key={date}>
                <span>{formatShortDate(date)}</span>
                <strong>{value == null ? "—" : `${Math.round(value)} kcal`}</strong>
              </div>
            );
          })}
        </details>
      </div>
    </section>
  );
}
