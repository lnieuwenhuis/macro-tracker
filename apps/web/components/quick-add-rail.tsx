"use client";

import type { QuickAddCandidate } from "@macro-tracker/db";
import { memo } from "react";

import styles from "./pace-dashboard.module.css";

type QuickAddRailProps = {
  items: QuickAddCandidate[];
  onAdd: (candidate: QuickAddCandidate) => void;
  emptyState?: React.ReactNode;
};

// Memoized to match MealCard: a parent re-render (a quantity edit, say) otherwise re-renders every card in the rail.
const QuickAddCard = memo(function QuickAddCard({
  candidate,
  onAdd,
}: {
  candidate: QuickAddCandidate;
  onAdd: (candidate: QuickAddCandidate) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onAdd(candidate)}
      className={styles.suggestion}
      aria-label={`Quick add ${candidate.label}`}
    >
      <span className={styles.plus} aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M10 3v14M3 10h14" />
        </svg>
      </span>
      <span className="min-w-0">
        <strong>{candidate.label}</strong>
        <span className={styles.breakdown}>
          <span className="text-[var(--color-bar-protein)]">P {candidate.proteinG}g</span>
          <span className="text-[var(--color-bar-carbs)]">C {candidate.carbsG}g</span>
          <span className="text-[var(--color-bar-fat)]">F {candidate.fatG}g</span>
        </span>
      </span>
      <span className={styles.energy}>{candidate.caloriesKcal}<small> kcal</small></span>
    </button>
  );
});

export function QuickAddRail({ items, onAdd, emptyState }: QuickAddRailProps) {
  if (items.length === 0) {
    return (
      <div className="py-4">
        {emptyState ?? (
          <p className="text-sm text-[var(--color-muted)]">No items yet.</p>
        )}
      </div>
    );
  }

  return (
    <div>
      {items.map((item, index) => (
        <QuickAddCard
          key={`${item.label}-${item.source}-${index}`}
          candidate={item}
          onAdd={onAdd}
        />
      ))}
    </div>
  );
}
