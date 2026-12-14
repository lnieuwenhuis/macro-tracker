"use client";

import type { MacroGoals, PeriodAverage, StatsPageData } from "@macro-tracker/db";

import { formatMacroValue } from "@/lib/formatting";
import { TransitionLink } from "./transition-link";
import styles from "./pace-progress.module.css";
import { AppShell, SettingsButton } from "./app-shell";
import { StatsPanels } from "./stats-shell";
import { SummaryCard } from "./summary-card";

type SummaryShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  periodAverages: PeriodAverage[];
  goals: MacroGoals;
  statsData: StatsPageData;
  todayStr?: string;
};

export function SummaryShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  periodAverages,
  goals,
  statsData,
  todayStr,
}: SummaryShellProps) {
  const nonEmptyAverages = periodAverages.filter((summary) => summary.loggedDays > 0);
  const rollingAverages = nonEmptyAverages.filter(
    (summary) => summary.label === "rolling7" || summary.label === "rolling30",
  );
  const categories = [
    { field: "proteinG", label: "Protein", color: "var(--color-bar-protein)" },
    { field: "carbsG", label: "Carbs", color: "var(--color-bar-carbs)" },
    { field: "fatG", label: "Fat", color: "var(--color-bar-fat)" },
  ] as const;

  return (
    <AppShell
      userEmail={userEmail}
      canAccessAdmin={canAccessAdmin}
      selectedDate={selectedDate}
      title="Summary"
      activeTab="summary"
      todayStr={todayStr}
      topBar={({ openSettings }) => (
        <div className={styles.header}>
          <div className={styles.title}>
            <span className={styles.caption}>Summary</span>
            <h1>Macro Trends</h1>
          </div>
          <SettingsButton onClick={openSettings} email={userEmail} />
        </div>
      )}
    >
      {rollingAverages.length > 0 && (
        <div className={styles.columns}>
          <SummaryCard
            periods={rollingAverages}
            dailyTotals={statsData.allDailyTotals}
            goal={goals.caloriesKcal}
          />
          <div className={styles.stack}>
            <h2 className={styles.heading}>Daily averages</h2>
            <table className={styles.breakdown} aria-label="Daily averages in grams">
              <thead>
                <tr>
                  <th scope="col">Macro</th>
                  {rollingAverages.map((item) => (
                    <th scope="col" key={item.label}>
                      {item.label === "rolling7" ? "7 days" : "30 days"}
                    </th>
                  ))}
                  <th scope="col">Goal</th>
                </tr>
              </thead>
              <tbody>
                {categories.map(({ field, label, color }) => (
                  <tr key={field}>
                    <th scope="row" style={{ color }}>{label}</th>
                    {rollingAverages.map((period) => (
                      <td key={period.label}>{formatMacroValue(period.averages[field])} g</td>
                    ))}
                    <td>{goals[field] == null ? "—" : `${formatMacroValue(goals[field])} g`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <TransitionLink
              className={styles.secondary}
              href={`/progress?date=${selectedDate}&tab=goals`}
            >
              Daily goals <span aria-hidden="true">→</span>
            </TransitionLink>
          </div>
        </div>
      )}
      <h2 className={styles.historyTitle}>Historical Insights</h2>
      <StatsPanels statsData={statsData} goals={goals} />
    </AppShell>
  );
}
