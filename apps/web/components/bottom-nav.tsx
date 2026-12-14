"use client";

import type { ScreenMotion } from "@/lib/navigation-motion";

import styles from "./app-shell.module.css";
import { LinkPendingPulse, TransitionLink } from "./transition-link";

type Tab = "log" | "progress" | "recipes" | "summary";

type BottomNavProps = {
  activeTab: Tab;
  selectedDate: string;
  onAdd: () => void;
};

type NavItem = {
  id: Tab;
  label: string;
  href: string;
  icon: React.ReactNode;
};

const TAB_ORDER: Record<Tab, number> = {
  log: 0,
  progress: 1,
  recipes: 2,
  summary: 3,
};

export function BottomNav({
  activeTab,
  selectedDate,
  onAdd,
}: BottomNavProps) {
  const items: NavItem[] = [
    {
      id: "log",
      label: "Food Log",
      href: `/?date=${selectedDate}`,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 6-4 11h4m0-11v18" />
        </svg>
      ),
    },
    {
      id: "progress",
      label: "Progress",
      href: `/progress?date=${selectedDate}&tab=goals`,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 20h18M6 15V9m6 6V3m6 12V6" />
        </svg>
      ),
    },
    {
      id: "recipes",
      label: "Food Library",
      href: `/library?date=${selectedDate}`,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4v16M9 4v16m5-16 5 16M14 13v7" />
        </svg>
      ),
    },
    {
      id: "summary",
      label: "Summary",
      href: `/summary?date=${selectedDate}`,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 3v11h11a9 9 0 1 1-11-11Zm4-1v8h8a9 9 0 0 0-8-8Z" />
        </svg>
      ),
    },
  ];

  const leftItems = items.slice(0, 2);
  const rightItems = items.slice(2);

  return (
    <nav aria-label="Primary" className={styles.nav}>
      <div className={styles.items}>
        {leftItems.map((item) => (
          <NavLink
            key={item.id}
            item={item}
            active={activeTab === item.id}
            activeTab={activeTab}
          />
        ))}

        <button type="button" onClick={onAdd} aria-label="Add food" className={styles.add}>
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 3v18M3 12h18" />
          </svg>
          <span>Add food</span>
        </button>

        {rightItems.map((item) => (
          <NavLink
            key={item.id}
            item={item}
            active={activeTab === item.id}
            activeTab={activeTab}
          />
        ))}
      </div>
    </nav>
  );
}

function NavLink({
  item,
  active,
  activeTab,
}: {
  item: NavItem;
  active: boolean;
  activeTab: Tab;
}) {
  const targetIndex = TAB_ORDER[item.id];
  const currentIndex = TAB_ORDER[activeTab];
  const motion: Exclude<ScreenMotion, "none" | "intro"> =
    targetIndex > currentIndex ? "screen-forward"
    : targetIndex < currentIndex ? "screen-backward"
    : "screen";

  return (
    <TransitionLink
      href={item.href}
      motion={motion}
      prefetch
      className={styles.link}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
    >
      <LinkPendingPulse className={styles.label}>
        {item.icon}
        {item.label.replace("Food ", "")}
      </LinkPendingPulse>
    </TransitionLink>
  );
}
