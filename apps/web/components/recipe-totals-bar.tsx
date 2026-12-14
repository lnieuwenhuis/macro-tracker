"use client";

import { roundToSingleDecimal } from "@/lib/numbers";

import styles from "./planning.module.css";

export function MacroLine({ proteinG, carbsG, fatG }: {
  proteinG: number;
  carbsG: number;
  fatG: number;
}) {
  return (
    <div className={styles.macroLine}>
      <span>P {roundToSingleDecimal(proteinG)}g</span>
      <span>C {roundToSingleDecimal(carbsG)}g</span>
      <span>F {roundToSingleDecimal(fatG)}g</span>
    </div>
  );
}

type RecipeTotalsBarProps = {
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalCaloriesKcal: number;
  portions: number;
};

export function RecipeTotalsBar({
  totalProteinG,
  totalCarbsG,
  totalFatG,
  totalCaloriesKcal,
  portions,
}: RecipeTotalsBarProps) {
  const safeParts = Math.max(portions, 1);
  const perProtein = roundToSingleDecimal(totalProteinG / safeParts);
  const perCarbs = roundToSingleDecimal(totalCarbsG / safeParts);
  const perFat = roundToSingleDecimal(totalFatG / safeParts);
  const perCalories = Math.round(totalCaloriesKcal / safeParts);

  return (
    <div className={styles.totals} aria-live="polite">
      <div>
        <h3 className={styles.caption}>
          Per Portion ({safeParts} portion{safeParts !== 1 ? "s" : ""})
        </h3>
        <p className={styles.energy}>{perCalories} <small>kcal</small></p>
        <div className={styles.splitBar} aria-hidden="true">
          <span style={{ flex: totalProteinG * 4 }} />
          <span style={{ flex: totalCarbsG * 4 }} />
          <span style={{ flex: totalFatG * 9 }} />
        </div>
        <MacroLine proteinG={perProtein} carbsG={perCarbs} fatG={perFat} />
      </div>
      <div className={styles.list}>
        <h3 className={`${styles.caption} pt-3`}>Total Recipe</h3>
        <strong>{Math.round(totalCaloriesKcal)} kcal</strong>
        <MacroLine proteinG={totalProteinG} carbsG={totalCarbsG} fatG={totalFatG} />
      </div>
    </div>
  );
}
