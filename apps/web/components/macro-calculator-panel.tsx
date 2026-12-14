"use client";

import { useId, useState } from "react";

import {
  ACTIVITY_LEVEL_OPTIONS,
  GOAL_PRESET_OPTIONS,
  calculateMacroTargets,
  getWeeklyWeightChangeEstimateKg,
  type ActivityLevelId,
  type GoalPresetId,
  type MacroCalculatorSex,
} from "@/lib/macro-calculator";

import { NumberInputField } from "./number-input-field";
import styles from "./pace-progress.module.css";

export type MacroTargetDraft = {
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type MacroCalculatorPanelProps = {
  disabled?: boolean;
  initialWeightKg?: number | null;
  applyLabel?: string;
  onApplyTargets: (targets: MacroTargetDraft) => void;
};

function toNullableNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function formatMacroInputValue(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatSignedCalories(value: number) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value} kcal`;
}

function formatWeeklyChangeLabel(calorieAdjustmentKcal: number) {
  if (calorieAdjustmentKcal === 0) {
    return "weight stable";
  }

  const estimateKg = getWeeklyWeightChangeEstimateKg(calorieAdjustmentKcal);
  const direction = calorieAdjustmentKcal < 0 ? "loss" : "gain";
  return `${estimateKg} kg/week ${direction}`;
}

export function MacroCalculatorPanel({
  disabled = false,
  initialWeightKg = null,
  applyLabel = "Apply to targets",
  onApplyTargets,
}: MacroCalculatorPanelProps) {
  const titleId = useId();
  const [sex, setSex] = useState<MacroCalculatorSex>("male");
  const [age, setAge] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState(
    initialWeightKg != null ? formatMacroInputValue(initialWeightKg) : "",
  );
  const [activityLevel, setActivityLevel] =
    useState<ActivityLevelId>("moderate");
  const [goalPreset, setGoalPreset] = useState<GoalPresetId>("maintain");
  const [calculatorError, setCalculatorError] = useState<string | null>(null);

  const parsedAge = toNullableNumber(age);
  const parsedHeightCm = toNullableNumber(heightCm);
  const parsedWeightKg = toNullableNumber(weightKg);
  const selectedActivity = ACTIVITY_LEVEL_OPTIONS.find(
    (option) => option.id === activityLevel,
  );
  const calculatedTargets =
    parsedAge != null && parsedHeightCm != null && parsedWeightKg != null
      ? calculateMacroTargets({
          sex,
          age: parsedAge,
          heightCm: parsedHeightCm,
          weightKg: parsedWeightKg,
          activityLevel,
          goalPreset,
        })
      : null;

  function updateCalculator(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setCalculatorError(null);
    };
  }

  function handleApplyCalculatedTargets() {
    if (!calculatedTargets) {
      setCalculatorError("Age, height, and weight are required.");
      return;
    }

    onApplyTargets(calculatedTargets.macros);
    setCalculatorError(null);
  }

  return (
    <section
      id="macro-calculator"
      aria-labelledby={titleId}
      className={styles.calculator}
      tabIndex={-1}
    >
      <h2 id={titleId} className={styles.heading}>Macro calculator</h2>
      <p className={styles.note}>
        Estimate daily targets from your measurements, activity and goal pace.
      </p>
      <div className={styles.calculatorBody}>
        <div className={styles.stack}>
          <div>
            <p className={styles.caption}>Sex · Mifflin-St Jeor</p>
            <div className={`${styles.choices} mt-2`} role="group" aria-label="Sex">
              {(["male", "female"] as const).map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={sex === option}
                  disabled={disabled}
                  onClick={() => {
                    setSex(option);
                    setCalculatorError(null);
                  }}
                >
                  {option === "male" ? "Male" : "Female"}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.fields}>
            <NumberInputField
              label="Age"
              unit="yrs"
              step="1"
              value={age}
              disabled={disabled}
              onChange={updateCalculator(setAge)}
            />
            <NumberInputField
              label="Height"
              unit="cm"
              step="0.1"
              value={heightCm}
              disabled={disabled}
              onChange={updateCalculator(setHeightCm)}
            />
            <NumberInputField
              label="Weight"
              unit="kg"
              step="0.1"
              value={weightKg}
              disabled={disabled}
              onChange={updateCalculator(setWeightKg)}
            />
          </div>
          <label>
            <span className={styles.caption}>Activity</span>
            <select
              className="my-1.5"
              value={activityLevel}
              disabled={disabled}
              onChange={(event) => {
                setActivityLevel(event.target.value as ActivityLevelId);
                setCalculatorError(null);
              }}
            >
              {ACTIVITY_LEVEL_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className={styles.note}>{selectedActivity?.description}</span>
          </label>
          <div role="group" aria-label="Goal pace">
            <h3 className={styles.caption}>Goal pace</h3>
            {GOAL_PRESET_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={goalPreset === option.id}
                onClick={() => {
                  setGoalPreset(option.id);
                  setCalculatorError(null);
                }}
                disabled={disabled}
                className={styles.preset}
              >
                <span>{option.label}</span>
                <span className="font-mono text-xs">
                  {formatSignedCalories(option.calorieAdjustmentKcal)}
                </span>
                <small>
                  {option.description} · {formatWeeklyChangeLabel(option.calorieAdjustmentKcal)}
                </small>
              </button>
            ))}
          </div>
        </div>

        <div className={styles.stack}>
          <div className={styles.panel} aria-live="polite">
            <h3 className={styles.caption}>Calculated targets</h3>
            {calculatedTargets ? (
              <>
                <p className={styles.readout}>
                  {calculatedTargets.targetCaloriesKcal} <small>kcal</small>
                </p>
                <div className={styles.macros}>
                  {([
                    ["Protein", calculatedTargets.macros.proteinG],
                    ["Carbs", calculatedTargets.macros.carbsG],
                    ["Fat", calculatedTargets.macros.fatG],
                  ] as const).map(([label, amount]) => (
                    <div key={label}>
                      <span className={styles.caption}>{label}</span>
                      <strong>{formatMacroInputValue(amount)} g</strong>
                    </div>
                  ))}
                </div>
                <div className={styles.line}>
                  <span>BMR</span>
                  <strong>{calculatedTargets.bmrKcal} kcal</strong>
                </div>
                <div className={styles.line}>
                  <span>TDEE</span>
                  <strong>{calculatedTargets.tdeeKcal} kcal</strong>
                </div>
                <p className={`mt-3 ${styles.note}`}>
                  Protein: {calculatedTargets.proteinTargetGPerKg} g/kg from{" "}
                  {formatMacroInputValue(calculatedTargets.proteinReferenceWeightKg)} kg{" "}
                  {calculatedTargets.proteinReferenceType} weight.
                </p>
              </>
            ) : (
              <p className={`mt-3 ${styles.note}`}>
                Age, height, and weight are required.
              </p>
            )}
          </div>
          {calculatorError && <p className={styles.error} role="alert">{calculatorError}</p>}
          {calculatedTargets && (
            <button
              type="button"
              onClick={handleApplyCalculatedTargets}
              disabled={disabled}
              className={styles.primary}
            >
              {applyLabel}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
