"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState, useTransition } from "react";

import type { ComposeAction } from "@/lib/compose";
import {
  formatSelectedDate,
  nextDateString,
  previousDateString,
} from "@/lib/formatting";
import {
  markNavigationRendered,
  prepareNavigationMotion,
  resolveNavigationMotion,
  type ScreenMotion,
} from "@/lib/navigation-motion";
import { getLocalDateString, getStartupDateRedirect } from "@/lib/startup-date";

import { LayoutNav } from "./layout-nav";
import { PaceBrand } from "./pace-brand";
import styles from "./app-shell.module.css";
import { ProfileSheet } from "./profile-sheet";
import { LinkPendingPulse, TransitionLink } from "./transition-link";
import { shouldSuppressGlobalShortcut } from "./overlay-portal";

type AppShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  title: string;
  activeTab: "log" | "progress" | "recipes" | "summary";
  showDateNavigation?: boolean;
  // Overrides the tab's default home for day navigation; /gym reuses activeTab="log" so it must pass its own path.
  basePath?: string;
  showGymShortcut?: boolean;
  // True on /gym itself: the standalone PWA has no browser chrome, so this is the only way back to the food log.
  gymShortcutActive?: boolean;
  gymPendingInviteCount?: number;
  onComposeAction?: (action: ComposeAction) => void;
  topBar?: (controls: { openSettings: () => void }) => ReactNode;
  children: ReactNode;
  // Resolved server-side via getRequestToday() to agree with the client's hydration render.
  todayStr?: string;
};

export function AppShell({
  userEmail,
  title,
  canAccessAdmin,
  selectedDate,
  activeTab,
  showDateNavigation = false,
  basePath: basePathProp,
  showGymShortcut = false,
  gymShortcutActive = false,
  gymPendingInviteCount = 0,
  onComposeAction,
  topBar,
  children,
  todayStr: todayStrProp,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startNavigation] = useTransition();
  const [profileOpen, setProfileOpen] = useState(false);
  const [screenMotion, setScreenMotion] = useState<ScreenMotion>("intro");
  const todayStr = useMemo(
    () => todayStrProp ?? getLocalDateString(),
    [todayStrProp],
  );
  const isToday = selectedDate === todayStr;
  const basePath = basePathProp ?? (activeTab === "summary" ? "/summary" : "/");
  const previousDateHref = `${basePath}?date=${previousDateString(selectedDate)}`;
  const nextDateHref = `${basePath}?date=${nextDateString(selectedDate)}`;
  const screenKey = `${pathname}?date=${selectedDate}`;
  const isDayMotion =
    screenMotion === "day-forward" ||
    screenMotion === "day-backward" ||
    screenMotion === "day-jump";
  const outerKey = isDayMotion ? pathname : screenKey;
  const outerMotion = isDayMotion ? "none" : screenMotion;
  const contentMotion = isDayMotion ? screenMotion : "none";

  // One-shot: re-checking on every selectedDate change races an in-flight router push (startup-date.test.ts).
  const hasCheckedStartupDate = useRef(false);

  // tests/e2e/test-users.ts#waitForAppReady polls this as the earliest hydrated-and-interactive signal.
  useEffect(() => {
    document.documentElement.dataset.appHydrated = "true";
  }, []);

  useEffect(() => {
    if (hasCheckedStartupDate.current) {
      return;
    }
    hasCheckedStartupDate.current = true;

    const params = new URLSearchParams(window.location.search);
    const nextDate = getStartupDateRedirect({
      requestedDate: params.get("date"),
      selectedDate,
      localDate: getLocalDateString(),
    });

    if (!nextDate) {
      return;
    }

    params.set("date", nextDate);

    startNavigation(() => {
      router.replace(`${window.location.pathname}?${params.toString()}`, {
        scroll: false,
      });
    });
  }, [router, selectedDate, startNavigation]);

  useEffect(() => {
    const nextMotion = resolveNavigationMotion(pathname, selectedDate);
    setScreenMotion(nextMotion);
    markNavigationRendered(pathname, selectedDate);
  }, [pathname, selectedDate]);

  useEffect(() => {
    if (!showDateNavigation) {
      return;
    }

    function handleKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
      }

      // UI-08: dialogs/menus own arrow keys while open; a consumed event must
      // not also navigate the day and remount the keyed page beneath them.
      if (shouldSuppressGlobalShortcut(event)) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
          return;
        }
        if (target.isContentEditable) {
          return;
        }
      }

      if (event.key === "ArrowLeft") {
        navigateToDate(previousDateString(selectedDate), "day-backward");
      } else {
        navigateToDate(nextDateString(selectedDate), "day-forward");
      }
    }

    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, basePath, showDateNavigation]);

  function navigateToDate(
    nextDate: string,
    motion: "day-forward" | "day-backward" | "day-jump" = "day-jump",
  ) {
    const href = `${basePath}?date=${nextDate}`;
    prepareNavigationMotion(href, motion);

    startNavigation(() => {
      router.push(href);
    });
  }

  useEffect(() => {
    if (!onComposeAction) return;

    function handleAddEvent(event: Event) {
      const action = (event as CustomEvent<ComposeAction>).detail;
      if (action) {
        event.preventDefault();
        onComposeAction!(action);
      }
    }

    window.addEventListener("macro-tracker-add", handleAddEvent);
    return () => window.removeEventListener("macro-tracker-add", handleAddEvent);
  }, [onComposeAction]);

  return (
    <>
      <main aria-label={title} className={styles.main}>
        <div className={styles.page}>
          <div
            key={outerKey}
            data-screen-motion={outerMotion}
            className="macro-screen-stage flex min-w-0 flex-col"
          >
            {showDateNavigation ? (
              <header className={styles.header}>
                <PaceBrand />
                <div className={styles.tools}>
                  {showGymShortcut ? (
                    <TransitionLink
                      href={
                        gymShortcutActive
                          ? `/?date=${selectedDate}`
                          : `/gym?date=${selectedDate}`
                      }
                      motion={gymShortcutActive ? "screen-backward" : "screen"}
                      className={styles.gym}
                      aria-label={
                        gymShortcutActive
                          ? "Back to food log"
                          : "Open gym schedule"
                      }
                      aria-current={gymShortcutActive ? "page" : undefined}
                    >
                      <LinkPendingPulse className="flex items-center justify-center">
                        {gymShortcutActive ? (
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
                        ) : (
                          <svg width="23" height="23" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="6.7" y1="9" x2="11.3" y2="9" />
                            <rect x="4.4" y="5.2" width="2.3" height="7.6" rx="1" />
                            <rect x="11.3" y="5.2" width="2.3" height="7.6" rx="1" />
                            <line x1="2.4" y1="6.8" x2="2.4" y2="11.2" />
                            <line x1="15.6" y1="6.8" x2="15.6" y2="11.2" />
                          </svg>
                        )}
                      </LinkPendingPulse>
                      {gymPendingInviteCount > 0 ? (
                        <span
                          className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[var(--color-accent)] ring-2 ring-[var(--color-surface-strong)]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </TransitionLink>
                  ) : null}
                  <SettingsButton onClick={() => setProfileOpen(true)} email={userEmail} />
                </div>
                <div className={styles.day}>
                  <TransitionLink
                    href={previousDateHref}
                    motion="day-backward"
                    className={styles.step}
                    aria-label="Previous day"
                  >
                    <LinkPendingPulse className="flex items-center justify-center">
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4l-5 5 5 5" />
                      </svg>
                    </LinkPendingPulse>
                  </TransitionLink>

                  <div className={styles.picker}>
                    <span
                      className={styles.dayText}
                      aria-hidden="true"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M7 3v4m10-4v4M3 10h18" />
                      </svg>
                      {isToday && "Today · "}{formatSelectedDate(selectedDate)}
                    </span>
                    <input
                      type="date"
                      value={selectedDate}
                      disabled={isPending}
                      onChange={(event) => {
                        const nextDate = event.target.value;
                        if (!nextDate || nextDate === selectedDate) return;
                        const motion =
                          nextDate < selectedDate ? "day-backward"
                          : nextDate > selectedDate ? "day-forward"
                          : "day-jump";

                        navigateToDate(nextDate, motion);
                      }}
                      aria-label="Pick a day"
                    />
                  </div>

                  <TransitionLink
                    href={nextDateHref}
                    motion="day-forward"
                    className={styles.step}
                    aria-label="Next day"
                  >
                    <LinkPendingPulse className="flex items-center justify-center">
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M7 4l5 5-5 5" />
                      </svg>
                    </LinkPendingPulse>
                  </TransitionLink>
                </div>
              </header>
            ) : null}

            <div
              key={screenKey}
              data-screen-motion={contentMotion}
              className="macro-screen-stage min-w-0 flex-1"
            >
              {!showDateNavigation && topBar ? topBar({
                openSettings: () => setProfileOpen(true),
              }) : null}

              {!showDateNavigation && !topBar ? (
                <div className="mb-3 flex justify-end">
                  <SettingsButton onClick={() => setProfileOpen(true)} email={userEmail} />
                </div>
              ) : null}
              {children}
            </div>
          </div>
        </div>
      </main>

      {showDateNavigation && !isToday ? (
        <div className={styles.returnBar}>
          <button
            type="button"
            onClick={() => navigateToDate(todayStr)}
            disabled={isPending}
            className={styles.today}
          >
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="2" width="10" height="9" rx="1.5" />
              <line x1="1" y1="5" x2="11" y2="5" />
              <line x1="4" y1="1" x2="4" y2="3" />
              <line x1="8" y1="1" x2="8" y2="3" />
            </svg>
            Today
          </button>
        </div>
      ) : null}

      <LayoutNav activeTab={activeTab} selectedDate={selectedDate} />
      <ProfileSheet
        open={profileOpen}
        userEmail={userEmail}
        canAccessAdmin={canAccessAdmin}
        selectedDate={selectedDate}
        onClose={() => setProfileOpen(false)}
      />
    </>
  );
}

export function SettingsButton({
  onClick,
  email,
  className = "",
}: {
  onClick: () => void;
  email?: string;
  className?: string;
}) {
  const initials = email?.split("@")[0]
    .split(/[._+-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <button
      type="button"
      onClick={onClick}
      className={[styles.avatar, className].join(" ")}
      aria-label="Open settings"
    >
      {initials || (
        <svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="6" r="3" />
          <path d="M3 15c1.5-2.5 4-3.5 6-3.5s4.5 1 6 3.5" />
        </svg>
      )}
    </button>
  );
}
