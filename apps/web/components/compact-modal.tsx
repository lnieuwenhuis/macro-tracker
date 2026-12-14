"use client";

import { type ReactNode, useRef } from "react";

import styles from "./capture.module.css";
import { CloseButton } from "./close-button";
import {
  OverlayPortal,
  useBodyScrollLock,
  useEscapeDismiss,
  useFocusTrap,
} from "./overlay-portal";

type CompactModalProps = {
  ariaLabel: string;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export function CompactModal({
  ariaLabel,
  title,
  onClose,
  children,
}: CompactModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock();
  useEscapeDismiss(true, onClose);
  useFocusTrap(true, dialogRef);

  return (
    <OverlayPortal>
      <div
        className={styles.backdrop}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        className={styles.panel}
      >
        <div className={styles.heading}>
          <h2>{title}</h2>
          <CloseButton onClick={onClose} />
        </div>

        {children}
      </div>
    </OverlayPortal>
  );
}
