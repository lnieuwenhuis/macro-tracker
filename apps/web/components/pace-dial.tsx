import styles from "./pace-dial.module.css";

type PaceDialProps = {
  eaten: number;
  goal: number;
  variant?: "landing" | "dashboard";
};

const calories = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

// The scale occupies 250° of the circle, centered on twelve o'clock.
function point(percent: number, radius: number) {
  const radians = (percent * 2.5 - 125) * Math.PI / 180;
  const x = 300 + Math.sin(radians) * radius;
  const y = 296 - Math.cos(radians) * radius;
  return [x.toFixed(2), y.toFixed(2)];
}

function arc(radius: number) {
  return `M${point(0, radius)}A${radius} ${radius} 0 1 1 ${point(100, radius)}`;
}

const scale = arc(241);
const innerScale = arc(219);
const ticks = Array.from({ length: 101 }, (_, index) => {
  const height = index % 10 === 0 ? 31 : index % 5 === 0 ? 22 : 12;
  return `M${point(index, 261)}L${point(index, 261 + height)}`;
});

export function PaceDial({ eaten, goal, variant = "dashboard" }: PaceDialProps) {
  const hasGoal = goal > 0;
  const over = hasGoal && eaten > goal;
  const percent = hasGoal ? (eaten / goal) * 100 : 0;
  const progress = Math.max(0, Math.min(100, percent));
  const amount = calories.format(hasGoal ? Math.abs(goal - eaten) : eaten);
  const label = !hasGoal ? "Eaten" : over ? "Over" : "Remaining";
  const landing = variant === "landing";

  return (
    <div className={styles.dial} data-variant={variant} data-over={over}>
      <svg viewBox="0 0 600 476" fill="none" aria-hidden="true">
        {ticks.map((d, index) => (
          <path
            key={d}
            d={d}
            strokeWidth={index % 5 ? 2 : 3.5}
            stroke={index < progress ? "var(--dial-color)" : "var(--dial-ticks)"}
          />
        ))}
        {landing && [25, 50, 75].map((value) => {
          const [x, y] = point(value, 195);
          return (
            <text key={value} x={x} y={y} textAnchor="middle" dominantBaseline="central">
              {value}%
            </text>
          );
        })}
        <path d={scale} stroke="var(--dial-track)" strokeWidth="21" />
        <path d={innerScale} stroke="var(--dial-ticks)" />
        {hasGoal && (
          <>
            <path
              className={styles.progress}
              d={scale}
              stroke="var(--dial-color)"
              pathLength="100"
              strokeWidth="21"
              strokeDasharray={`${progress} 100`}
            />
            <g
              className={styles.needle}
              style={{ transform: `rotate(${-125 + progress * 2.5}deg)` }}
            >
              <path d="M300 10V70" stroke="var(--color-app-bg)" strokeWidth="10" />
              <path d="M300 5V72" stroke="currentColor" strokeWidth="4" />
              <circle cx="300" cy="55" r="10" stroke="var(--color-app-bg)" strokeWidth="4" fill="currentColor" />
            </g>
          </>
        )}
      </svg>
      <div className={styles.center}>
        <span className={styles.label}>{landing ? `Kcal ${label}` : label}</span>
        <strong
          className={styles.amount}
          style={{ fontSize: `min(var(--dial-size), ${98 / amount.length}cqi)` }}
        >
          {amount}
        </strong>
        <span className={styles.percent}>
          {!landing && "kcal / "}
          {hasGoal ? `${Math.round(percent)}% eaten` : "No goal set"}
        </span>
      </div>
      {hasGoal && (
        <div className={styles.readings}>
          <div>
            <span className={styles.label}>Eaten</span>
            <strong>{calories.format(eaten)}</strong>
          </div>
          <div>
            <span className={styles.label}>Goal</span>
            <strong>{calories.format(goal)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
