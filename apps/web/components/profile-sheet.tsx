"use client";

import { useRef } from "react";

import { APP_VERSION_LABEL } from "@/lib/app-version";

import styles from "./account.module.css";
import { CloseButton } from "./close-button";
import {
  OverlayPortal,
  useBodyScrollLock,
  useDismissableLayer,
  useFocusTrap,
} from "./overlay-portal";
import { ThemePicker } from "./theme-toggle";
import { TransitionLink } from "./transition-link";

type ProfileSheetProps = {
  open: boolean;
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  onClose: () => void;
};

export function ProfileSheet({
  open,
  userEmail,
  canAccessAdmin,
  selectedDate,
  onClose,
}: ProfileSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(open);
  useDismissableLayer({ active: open, layerRef: panelRef, onDismiss: onClose });
  useFocusTrap(open, panelRef);

  if (!open) {
    return null;
  }

  return (
    <OverlayPortal>
      <div className="fixed inset-0 z-50">
        <div className="absolute inset-0 bg-black/60" />
        <div className="absolute inset-y-0 right-0 flex w-full justify-end">
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            tabIndex={-1}
            className={styles.sheet}
          >
            <div className={styles.header}>
              <h2 className={styles.sectionTitle}>Settings</h2>
              <CloseButton
                onClick={onClose}
                label="Close settings"
                iconSize={20}
              />
            </div>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-1 py-5">
              <div className="space-y-1">
                <span className={styles.caption}>Account</span>
                <p className="font-semibold">{userEmail}</p>
              </div>
              <ThemePicker />

              <nav aria-label="Settings shortcuts">
                <span className={styles.caption}>Shortcuts</span>
                {[
                  [`/library?date=${selectedDate}`, "Food Library"],
                  [`/planner?date=${selectedDate}`, "Meal Planner"],
                  ["/settings/api", "API Access"],
                  ...(canAccessAdmin ? [["/admin", "Admin Panel"]] : []),
                ].map(([href, label]) => (
                  <TransitionLink href={href} key={href} onClick={onClose} className={styles.shortcut}>
                    {label}
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="m6 3 6 6-6 6" />
                    </svg>
                  </TransitionLink>
                ))}
              </nav>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-[var(--color-border)] pt-3">
              <p className="font-mono text-xs text-[var(--color-muted)]">{APP_VERSION_LABEL}</p>
              <form action="/api/auth/logout" method="post">
                <button type="submit" className={styles.dangerAction}>
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </OverlayPortal>
  );
}
