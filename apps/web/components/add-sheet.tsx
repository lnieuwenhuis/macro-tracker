"use client";

import { useRef } from "react";

import type { ComposeAction } from "@/lib/compose";

import styles from "./capture.module.css";
import { CloseButton } from "./close-button";
import {
  OverlayPortal,
  useBodyScrollLock,
  useDismissableLayer,
  useFocusTrap,
} from "./overlay-portal";

type AddSheetProps = {
  open: boolean;
  onClose: () => void;
  onSelect: (action: ComposeAction) => void;
};

const SHORTCUTS: ComposeAction[] = ["template", "custom", "scan", "photo", "recipe"];

const ACTIONS: Array<{
  action: ComposeAction;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  {
    action: "template",
    label: "Template",
    description: "Reuse saved items",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6" width="10" height="10" rx="1.5" />
        <path d="M3 12H2V2h10v1" />
      </svg>
    ),
  },
  {
    action: "custom",
    label: "Custom",
    description: "Enter macros manually",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="m2 12 10-10 4 4L6 16H2zM10 4l4 4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    action: "photo",
    label: "Photo",
    description: "Estimate from a meal photo",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="4" width="13" height="10.5" rx="2.2" />
        <path d="M6 4l1.2-1.4h3.6L12 4" />
        <circle cx="9" cy="9.2" r="2.6" />
      </svg>
    ),
  },
  {
    action: "recipe",
    label: "Recipe",
    description: "Add a saved recipe",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="2.5" width="12" height="13" rx="2" />
        <path d="M6 6h6" />
        <path d="M6 9h6" />
        <path d="M6 12h4" />
      </svg>
    ),
  },
];

export function AddSheet({
  open,
  onClose,
  onSelect,
}: AddSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(open);
  useDismissableLayer({
    active: open,
    layerRef: panelRef,
    onDismiss: onClose,
    onKeyDown: (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const actionIndex = Number(event.key) - 1;
      const action = SHORTCUTS[actionIndex];
      if (action) {
        event.preventDefault();
        onSelect(action);
      }
    },
  });
  useFocusTrap(open, panelRef);

  if (!open) {
    return null;
  }

  return (
    <OverlayPortal>
      <div className={styles.backdrop} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Add to food log"
        tabIndex={-1}
        className={styles.panel}
      >
        <div className={styles.heading}>
          <h2>Add to Food Log</h2>
          <CloseButton onClick={onClose} label="Close add menu" />
        </div>

        <button
          type="button"
          className="mb-1 grid w-full grid-cols-2 items-stretch overflow-hidden rounded-lg bg-[var(--color-accent)] text-left text-[var(--color-on-accent)]"
          onClick={() => onSelect("scan")}
          aria-keyshortcuts="3"
        >
          <span className="self-center p-4">
            <span className="block text-xl font-bold tracking-tight">
              Scan <kbd aria-hidden="true" className="hidden text-xs md:inline">3</kbd>
            </span>
            <span className="mt-1 block text-sm">Use a barcode</span>
          </span>
          <span className="grid min-h-26 place-items-center bg-[#24282c] p-3" aria-hidden="true">
            <svg viewBox="0 0 140 86" fill="none" className="w-full max-w-40">
              <path d="M2 21V2H21M119 2H138V21M138 65V84H119M21 84H2V65" stroke="#cefa58" strokeWidth="2" />
              <rect x="14" y="12" width="112" height="62" rx="3" fill="white" />
              <path d="M22 43H118" stroke="#111417" strokeWidth="46" strokeDasharray="2 2 3 2 1 4 2 3 5 1 3 2 1 2 3 3 2 1 2 4 1 2 5 3" />
              <path d="M6 42H134" stroke="#ff6044" strokeWidth="2" />
            </svg>
          </span>
        </button>

        {ACTIONS.map((item) => {
          const shortcut = String(SHORTCUTS.indexOf(item.action) + 1);
          return (
            <button
              key={item.action}
              type="button"
              onClick={() => onSelect(item.action)}
              aria-keyshortcuts={shortcut}
              className="flex w-full items-center gap-3 border-b border-[var(--color-border)] py-3 text-left last:border-none hover:text-[var(--color-accent)]"
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="flex-1">
                <span className={styles.resultName}>{item.label}</span>
                <span className="mt-0.5 block text-[13px] text-[var(--color-muted)]">
                  {item.description}
                </span>
              </span>
              <kbd aria-hidden="true" className="hidden text-xs text-[var(--color-muted)] md:block">
                {shortcut}
              </kbd>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
          );
        })}
      </div>
    </OverlayPortal>
  );
}
