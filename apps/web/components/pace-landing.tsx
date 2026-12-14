"use client";

import { useState } from "react";

import { PaceBrand } from "./pace-brand";
import { PaceDial } from "./pace-dial";
import { TransitionLink } from "./transition-link";
import styles from "./pace-landing.module.css";

const nutrients = [
  { name: "Protein", goal: 150, factor: 4, color: "var(--color-bar-protein)" },
  { name: "Carbs", goal: 247, factor: 4, color: "var(--color-bar-carbs)" },
  { name: "Fat", goal: 68, factor: 9, color: "var(--color-bar-fat)" },
];

const meals = [
  { group: "Breakfast", name: "Blueberry oats", grams: [28, 53, 12] },
  { group: "Lunch", name: "Chicken & grain salad", grams: [46, 65, 18] },
  { group: "Snack", name: "Orange yogurt bowl", grams: [20, 33, 12] },
  { group: "Dinner", name: "Salmon & greens", grams: [42, 54, 20] },
];

const dailyGoal = 2200;
const dinnerIndex = 3;
const initialDay = meals.map((_, index) => index !== dinnerIndex);

function energy(grams: number[]) {
  return grams.reduce((sum, amount, i) => sum + amount * nutrients[i].factor, 0);
}

function EnergySplit({ grams, className }: { grams: number[]; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {nutrients.map(({ name, color, factor }, i) => (
        <span key={name} style={{ backgroundColor: color, flex: grams[i] * factor }} />
      ))}
    </span>
  );
}

function LoginLinks() {
  return (
    <div className={styles.links}>
      <TransitionLink href="/login">Sign in</TransitionLink>
      <TransitionLink href="/login" className={styles.primary}>
        <span>Start<span className={styles.suffix}> tracking</span></span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12h19m-8-8 8 8-8 8" />
        </svg>
      </TransitionLink>
    </div>
  );
}

export function PaceLanding() {
  const [selected, setSelected] = useState(initialDay);
  const grams = nutrients.map((_, i) =>
    meals.reduce((sum, meal, j) => sum + (selected[j] ? meal.grams[i] : 0), 0),
  );
  const eaten = energy(grams);
  const dinnerLogged = selected[dinnerIndex];

  function toggleMeal(index: number) {
    setSelected((day) => day.map((active, i) => i === index ? !active : active));
  }

  return (
    <div className={styles.landing}>
      <header className={styles.header}>
        <PaceBrand className={styles.brand} />
        <nav aria-label="Welcome">
          <a className={styles.explain} href="#breakdown">How it works</a>
          <LoginLinks />
        </nav>
      </header>
      <main className={styles.main}>
        <section className={styles.demo} aria-labelledby="sample-log">
          <div className={styles.head}>
            <span className={styles.label}>Sample day</span>
            <button type="button" className={styles.reset} aria-label="Reset sample day" onClick={() => setSelected(initialDay)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 11a9 9 0 1 1 1.8 6M3 4v7h7" />
              </svg>
              <span>Reset</span>
            </button>
          </div>
          <h1 id="sample-log">Food log</h1>
          <div className={styles.instrument}>
            <PaceDial variant="landing" eaten={eaten} goal={dailyGoal} />
            <div className={styles.nutrients}>
              {nutrients.map(({ name, goal, color }, i) => (
                <div key={name}>
                  <span className={styles.label} style={{ color }}>{name}</span>
                  <strong>{grams[i]}</strong> <small>/ {goal} g</small>
                  <div className={styles.bar} aria-hidden="true">
                    <span style={{ backgroundColor: color, width: `${Math.min(100, 100 * grams[i] / goal)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className={styles.intro}>Switch meals between planned and eaten to see how they change your daily macros.</p>
          <div className={styles.meals} role="group" aria-label="Select the meals you ate">
            {meals.map(({ group, name, grams }, i) => (
              <button
                type="button"
                key={name}
                className={styles.meal}
                aria-pressed={selected[i]}
                onClick={() => toggleMeal(i)}
              >
                <span className={styles.mark}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={selected[i] ? "M4 12l5 5L20 6" : "M12 3a9 9 0 1 0 .1 0M12 6v6l4 2"} />
                  </svg>
                </span>
                <span>
                  <span className={styles.state}>{group} · {selected[i] ? "Eaten" : "Planned"}</span>
                  <span className={styles.name}>{name}</span>
                  <EnergySplit grams={grams} className={styles.strip} />
                </span>
                <span className={styles.calories}>{energy(grams)}<small>kcal</small></span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`${styles.dinner} ${styles.primary}`}
            data-logged={dinnerLogged}
            onClick={() => toggleMeal(dinnerIndex)}
          >
            <span>{dinnerLogged ? "Undo dinner" : "Log salmon & greens"}</span>
            <span>{dinnerLogged ? "−" : "+"}{energy(meals[dinnerIndex].grams)} kcal</span>
          </button>
          <span className="sr-only" role="status">
            {dailyGoal - eaten} kcal remaining. {grams[0]} g protein, {grams[1]} g carbs, {grams[2]} g fat.
          </span>
        </section>
        <section className={styles.details} aria-labelledby="breakdown">
          <div>
            <h2 id="breakdown">Where the calories come from</h2>
            <p>
              Only eaten food counts. Here’s how the protein, carbs and fat in this sample log add up.
              In your own log, scan a barcode or pick a saved meal to add its macros.
            </p>
            <a href="#sample-log">Try another combination <span aria-hidden="true">↑</span></a>
          </div>
          <div>
            <EnergySplit grams={grams} className={styles.split} />
            {nutrients.map(({ name, factor, color }, i) => (
              <div className={styles.calc} key={name}>
                <span className={styles.label} style={{ color }}>{name}</span>
                <span className={styles.rule}>{grams[i]} g × {factor}</span>
                <span className={styles.value}>{grams[i] * factor} kcal</span>
              </div>
            ))}
            <div className={styles.summary}>
              Energy eaten <span className={styles.value}>{eaten.toLocaleString("en-US")} kcal</span>
            </div>
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <div className={styles.end}>
          <h2>Set your daily targets.</h2>
          <LoginLinks />
        </div>
      </footer>
    </div>
  );
}
