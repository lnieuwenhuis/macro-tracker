"use client";

import { formatSelectedDate } from "@/lib/formatting";

import { SettingsButton } from "./app-shell";
import styles from "./planning.module.css";
import { TransitionLink } from "./transition-link";

type LibraryHubKey = "library" | "recipes" | "planner";

export function LibraryHeading({
  title,
  selectedDate,
  openSettings,
  userEmail,
}: {
  title: string;
  selectedDate: string;
  openSettings: () => void;
  userEmail: string;
}) {
  return (
    <div className={styles.pageHeading}>
      <div>
        <p className={styles.caption}>Plan · {formatSelectedDate(selectedDate)}</p>
        <h1>{title}</h1>
      </div>
      <SettingsButton onClick={openSettings} email={userEmail} />
    </div>
  );
}

export function LibraryHubNav({
  active,
  selectedDate,
}: {
  active: LibraryHubKey;
  selectedDate: string;
}) {
  const links = [
    { id: "library", label: "Foods", href: `/library?date=${selectedDate}` },
    { id: "templates", label: "Templates", href: `/?date=${selectedDate}&compose=template&templateKind=food` },
    { id: "recipes", label: "Recipes", href: `/recipes?date=${selectedDate}` },
    { id: "planner", label: "Planner", href: `/planner?date=${selectedDate}` },
  ];

  return (
    <nav aria-label="Food library sections" className={styles.nav}>
      {links.map(({ id, label, href }) => (
        <TransitionLink
          key={id}
          href={href}
          aria-label={id === "library" ? "Food Library · Foods" : undefined}
          aria-current={active === id ? "page" : undefined}
        >
          {label}
        </TransitionLink>
      ))}
    </nav>
  );
}
