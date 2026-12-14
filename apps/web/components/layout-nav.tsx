"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { ComposeAction } from "@/lib/compose";
import { prepareNavigationMotion } from "@/lib/navigation-motion";

import { AddSheet } from "./add-sheet";
import { BottomNav } from "./bottom-nav";

type LayoutNavProps = {
  selectedDate: string;
  activeTab: "log" | "progress" | "recipes" | "summary";
};

export function LayoutNav({ selectedDate, activeTab }: LayoutNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  function handleAddSelection(action: ComposeAction) {
    setAddSheetOpen(false);

    if (pathname === "/") {
      // On the log page: delegate to the dashboard shell via custom event
      const event = new CustomEvent("macro-tracker-add", {
        cancelable: true,
        detail: action,
      });
      if (!window.dispatchEvent(event)) {
        return;
      }
    }

    // If the dashboard shell has not hydrated yet, use the URL compose fallback.
    const href = `/?date=${selectedDate}&compose=${action}`;
    prepareNavigationMotion(href, "screen-backward");
    startNavigation(() => {
      router.push(href);
    });
  }

  return (
    <>
      <BottomNav
        activeTab={activeTab}
        selectedDate={selectedDate}
        onAdd={() => setAddSheetOpen(true)}
      />

      <AddSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        onSelect={handleAddSelection}
      />
    </>
  );
}
