"use client";

import type { WeightUnit } from "@macro-tracker/db";
import { useRouter } from "next/navigation";
import { useRef, useState, type Ref } from "react";

import { completeOnboardingAction } from "@/lib/actions";
import {
  convertWeight,
  normalizeOnboardingWeightKg,
} from "@/lib/onboarding-weight";
import {
  getNumberFieldError,
  getPositiveOptionalFieldError,
  snapshotNumberValidity,
} from "@/lib/number-input-validity";
import { parsePositiveNumber } from "@/lib/numbers";
import { getLocalDateString } from "@/lib/startup-date";
import { useActionRunner } from "@/lib/use-action-runner";

import styles from "./account.module.css";
import {
  MacroCalculatorPanel,
  formatMacroInputValue,
  type MacroTargetDraft,
} from "./macro-calculator-panel";
import { NumberInputField } from "./number-input-field";
import { PaceBrand } from "./pace-brand";
import { getPresetDraftError, presetDraftToInput } from "./preset-modal";
import { ThemePicker } from "./theme-toggle";

type OnboardingShellProps = {
  userEmail: string;
  preferredWeightUnit: WeightUnit;
};

function OnboardingNumberInput({
  label,
  value,
  unit,
  inputRef,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  unit: string;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <NumberInputField
      label={label}
      value={value}
      unit={unit}
      step={unit === "kcal" ? "1" : "0.1"}
      fieldClassName={`${styles.caption} mb-1.5`}
      inputClassName={`${styles.field} ${unit === "kcal" ? styles.energy : styles.number}`}
      unitClassName="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--color-muted)]"
      inputRef={inputRef}
      invalid={invalid}
      onChange={onChange}
    />
  );
}

export function OnboardingShell({
  userEmail,
  preferredWeightUnit,
}: OnboardingShellProps) {
  const router = useRouter();
  const { run, isPending, error, setError, clearError } = useActionRunner();
  const [unit, setUnit] = useState<WeightUnit>(preferredWeightUnit);
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [goalWeight, setGoalWeight] = useState("");
  const [currentWeight, setCurrentWeight] = useState("");
  // UI-17: canonical kg values preserve entered precision across unit-only
  // toggles; display text may round, but saves use the canonical value.
  const [currentWeightCanonicalKg, setCurrentWeightCanonicalKg] = useState<number | null>(null);
  const [goalWeightCanonicalKg, setGoalWeightCanonicalKg] = useState<number | null>(null);
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
  const [templateLabel, setTemplateLabel] = useState("");
  const [templateProtein, setTemplateProtein] = useState("");
  const [templateCarbs, setTemplateCarbs] = useState("");
  const [templateFat, setTemplateFat] = useState("");
  const [templateCalories, setTemplateCalories] = useState("");
  const goalsHeading = useRef<HTMLHeadingElement>(null);
  const templateDetails = useRef<HTMLDetailsElement>(null);
  const caloriesRef = useRef<HTMLInputElement>(null);
  const proteinRef = useRef<HTMLInputElement>(null);
  const carbsRef = useRef<HTMLInputElement>(null);
  const fatRef = useRef<HTMLInputElement>(null);
  const currentWeightRef = useRef<HTMLInputElement>(null);
  const goalWeightRef = useRef<HTMLInputElement>(null);
  const templateProteinRef = useRef<HTMLInputElement>(null);
  const templateCarbsRef = useRef<HTMLInputElement>(null);
  const templateFatRef = useRef<HTMLInputElement>(null);
  const templateCaloriesRef = useRef<HTMLInputElement>(null);

  function displayFromCanonical(canonicalKg: number | null, fallback: string, nextUnit: WeightUnit) {
    if (fallback.trim() === "" || canonicalKg == null) {
      return fallback;
    }

    // Weight display follows the stored two-decimal precision; the macro
    // one-decimal formatter would show 72.5 for an entered 72.55 kg.
    return String(convertWeight(canonicalKg, "kg", nextUnit));
  }

  function changeUnit(nextUnit: WeightUnit) {
    if (nextUnit === unit) {
      return;
    }

    // Unit-only toggles re-render from the canonical value so 72.55 kg
    // survives kg -> lb -> kg without collapsing to one-decimal display text.
    // Invalid/empty text is left untouched and stays invalid until edited.
    setCurrentWeight((prev) => displayFromCanonical(currentWeightCanonicalKg, prev, nextUnit));
    setGoalWeight((prev) => displayFromCanonical(goalWeightCanonicalKg, prev, nextUnit));
    setUnit(nextUnit);
  }

  function editWeight(
    value: string,
    setDisplay: (value: string) => void,
    setCanonical: (value: number | null) => void,
    field: string,
  ) {
    setDisplay(value);
    setCanonical(normalizeOnboardingWeightKg(value, unit));
    setInvalidFields((prev) => ({ ...prev, [field]: false }));
    clearError();
  }

  function applyCalculatedTargets(targets: MacroTargetDraft) {
    setCalories(String(targets.caloriesKcal));
    setProtein(formatMacroInputValue(targets.proteinG));
    setCarbs(formatMacroInputValue(targets.carbsG));
    setFat(formatMacroInputValue(targets.fatG));
    setInvalidFields({});
    clearError();
    goalsHeading.current?.focus();
  }

  function failWith(field: string, message: string) {
    setInvalidFields({ [field]: true });
    setError(message);
  }

  function submit() {
    // UI-28: fractional calories (200.5) and incomplete exponents (1e with
    // native badInput) fail here with a field error and make no mutation call.
    // Empty optional fields stay legitimate and map to null downstream.
    const calorieError = getNumberFieldError({
      value: calories,
      label: "Calories",
      validity: snapshotNumberValidity(caloriesRef.current),
      integer: true,
      min: 1,
      optional: true,
    });
    if (calorieError) {
      failWith("Calories", "Calories must be a whole number, or cleared.");
      return;
    }

    for (const check of [
      { label: "Protein", value: protein, ref: proteinRef },
      { label: "Carbs", value: carbs, ref: carbsRef },
      { label: "Fat", value: fat, ref: fatRef },
    ] as const) {
      const fieldError = getPositiveOptionalFieldError(
        check.value,
        check.label,
        snapshotNumberValidity(check.ref.current),
      );
      if (fieldError) {
        failWith(check.label, fieldError);
        return;
      }
    }

    for (const check of [
      { label: "Current weight", value: currentWeight, ref: currentWeightRef, field: "Current" },
      { label: "Goal weight", value: goalWeight, ref: goalWeightRef, field: "Goal" },
    ] as const) {
      const fieldError = getPositiveOptionalFieldError(
        check.value,
        check.label,
        snapshotNumberValidity(check.ref.current),
      );
      if (fieldError) {
        failWith(check.field, fieldError);
        return;
      }
    }

    if (templateLabel.trim()) {
      for (const check of [
        { label: "Protein", value: templateProtein, ref: templateProteinRef, field: "Template protein" },
        { label: "Carbs", value: templateCarbs, ref: templateCarbsRef, field: "Template carbs" },
        { label: "Fat", value: templateFat, ref: templateFatRef, field: "Template fat" },
        { label: "Calories", value: templateCalories, ref: templateCaloriesRef, field: "Template calories" },
      ] as const) {
        const native = snapshotNumberValidity(check.ref.current);
        if (native.badInput || native.rangeUnderflow || native.rangeOverflow) {
          if (templateDetails.current) templateDetails.current.open = true;
          failWith(check.field, `${check.label} is not a valid number yet. Finish or clear it before saving.`);
          return;
        }
      }

      const templateError = getPresetDraftError({
        label: templateLabel,
        proteinG: templateProtein,
        carbsG: templateCarbs,
        fatG: templateFat,
        caloriesKcal: templateCalories,
      });
      if (templateError) {
        if (templateDetails.current) templateDetails.current.open = true;
        setError(templateError);
        return;
      }
    }

    setInvalidFields({});
    run(
      () => {
        const starterTemplate = templateLabel.trim()
          ? presetDraftToInput({
              label: templateLabel,
              proteinG: templateProtein,
              carbsG: templateCarbs,
              fatG: templateFat,
              caloriesKcal: templateCalories,
            })
          : null;

        // Resolved on the device, not the server, so the first weigh-in lands on the user's own calendar day.
        const currentDate = getLocalDateString();

        return completeOnboardingAction({
          preferredWeightUnit: unit,
          goals: {
            caloriesKcal: parsePositiveNumber(calories),
            proteinG: parsePositiveNumber(protein),
            carbsG: parsePositiveNumber(carbs),
            fatG: parsePositiveNumber(fat),
          },
          // UI-17: saves use the canonical kg value so toggles never lose precision.
          goalWeightKg: goalWeight.trim()
            ? (goalWeightCanonicalKg ?? normalizeOnboardingWeightKg(goalWeight, unit))
            : null,
          currentWeightKg: currentWeight.trim()
            ? (currentWeightCanonicalKg ?? normalizeOnboardingWeightKg(currentWeight, unit))
            : null,
          currentWeightDate: currentDate,
          starterTemplate,
        });
      },
      {
        fallbackError: "Unable to finish setup.",
        refresh: true,
        onSuccess: () => router.replace("/"),
      },
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <PaceBrand />
        <span className="text-sm text-[var(--color-muted)]">{userEmail}</span>
      </header>
      <div className={styles.title}>
        <span className={styles.caption}>Account</span>
        <h1>Set up your tracker</h1>
        <p>Fill in what you know. You can set or change your targets later.</p>
        <a className={styles.link} href="#macro-calculator">
          Use the macro calculator <span aria-hidden="true">↓</span>
        </a>
      </div>
      <div className={styles.columns}>
        <div className="min-w-0 space-y-8">
          <section className={styles.block}>
            <h2 ref={goalsHeading} tabIndex={-1} className={styles.sectionTitle}>Daily goals</h2>
            <div className={styles.fields}>
              <OnboardingNumberInput label="Calories" unit="kcal" value={calories} inputRef={caloriesRef} invalid={invalidFields.Calories} onChange={(v) => { setCalories(v); setInvalidFields((prev) => ({ ...prev, Calories: false })); clearError(); }} />
              <OnboardingNumberInput label="Protein" unit="g" value={protein} inputRef={proteinRef} invalid={invalidFields.Protein} onChange={(v) => { setProtein(v); setInvalidFields((prev) => ({ ...prev, Protein: false })); clearError(); }} />
              <OnboardingNumberInput label="Carbs" unit="g" value={carbs} inputRef={carbsRef} invalid={invalidFields.Carbs} onChange={(v) => { setCarbs(v); setInvalidFields((prev) => ({ ...prev, Carbs: false })); clearError(); }} />
              <OnboardingNumberInput label="Fat" unit="g" value={fat} inputRef={fatRef} invalid={invalidFields.Fat} onChange={(v) => { setFat(v); setInvalidFields((prev) => ({ ...prev, Fat: false })); clearError(); }} />
            </div>
          </section>

          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Weight</h2>
            <div className="grid grid-cols-2 gap-3 min-[450px]:grid-cols-[6rem_repeat(2,minmax(0,1fr))]">
              <label className="col-span-2 min-[450px]:col-span-1">
                <span className={`${styles.caption} mb-1.5`}>
                  Unit
                </span>
                <select
                  value={unit}
                  onChange={(event) => changeUnit(event.target.value as WeightUnit)}
                  className={styles.field}
                >
                  <option value="kg">kg</option>
                  <option value="lb">lb</option>
                </select>
              </label>
              <OnboardingNumberInput label="Current" unit={unit} value={currentWeight} inputRef={currentWeightRef} invalid={invalidFields.Current} onChange={(v) => editWeight(v, setCurrentWeight, setCurrentWeightCanonicalKg, "Current")} />
              <OnboardingNumberInput label="Goal" unit={unit} value={goalWeight} inputRef={goalWeightRef} invalid={invalidFields.Goal} onChange={(v) => editWeight(v, setGoalWeight, setGoalWeightCanonicalKg, "Goal")} />
            </div>
          </section>
        </div>
        <div className="min-w-0 space-y-8">
          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Starter template</h2>
            <p className="text-sm text-[var(--color-muted)]">Save a food you eat often to reuse its nutrition details.</p>
            <input
              type="text"
              value={templateLabel}
              onChange={(event) => {
                if (!templateLabel.trim() && event.target.value.trim() && templateDetails.current) {
                  templateDetails.current.open = true;
                }
                setTemplateLabel(event.target.value);
                clearError();
              }}
              placeholder="Optional favorite food"
              aria-label="Favorite food name"
              className={styles.field}
            />
            <details ref={templateDetails} className="group">
              <summary className="flex min-h-11 items-center justify-between border-y border-[var(--color-border)] font-semibold">
                Template nutrition
                <span aria-hidden="true" className="text-[var(--color-accent)] group-open:rotate-45">+</span>
              </summary>
              <div className={`${styles.fields} mt-4`}>
                <OnboardingNumberInput
                  label="Protein"
                  unit="g"
                  value={templateProtein}
                  inputRef={templateProteinRef}
                  invalid={invalidFields["Template protein"]}
                  onChange={(value) => {
                    setTemplateProtein(value);
                    setInvalidFields((prev) => ({ ...prev, "Template protein": false }));
                    clearError();
                  }}
                />
                <OnboardingNumberInput
                  label="Carbs"
                  unit="g"
                  value={templateCarbs}
                  inputRef={templateCarbsRef}
                  invalid={invalidFields["Template carbs"]}
                  onChange={(value) => {
                    setTemplateCarbs(value);
                    setInvalidFields((prev) => ({ ...prev, "Template carbs": false }));
                    clearError();
                  }}
                />
                <OnboardingNumberInput
                  label="Fat"
                  unit="g"
                  value={templateFat}
                  inputRef={templateFatRef}
                  invalid={invalidFields["Template fat"]}
                  onChange={(value) => {
                    setTemplateFat(value);
                    setInvalidFields((prev) => ({ ...prev, "Template fat": false }));
                    clearError();
                  }}
                />
                <OnboardingNumberInput
                  label="Calories"
                  unit="kcal"
                  value={templateCalories}
                  inputRef={templateCaloriesRef}
                  invalid={invalidFields["Template calories"]}
                  onChange={(value) => {
                    setTemplateCalories(value);
                    setInvalidFields((prev) => ({ ...prev, "Template calories": false }));
                    clearError();
                  }}
                />
              </div>
            </details>
          </section>

          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Appearance</h2>
            <ThemePicker />
          </section>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <button
            type="button"
            disabled={isPending}
            onClick={submit}
            className={styles.primary}
          >
            {isPending ? "Saving..." : "Start tracking"}
          </button>
        </div>
      </div>
      <div className="mt-10">
        <MacroCalculatorPanel
          disabled={isPending}
          applyLabel="Apply to daily goals"
          onApplyTargets={applyCalculatedTargets}
        />
      </div>
    </main>
  );
}
