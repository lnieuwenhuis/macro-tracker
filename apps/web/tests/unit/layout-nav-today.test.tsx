/** @vitest-environment jsdom */
// UI-15: LayoutNav must not recompute "today" during render (SSR/client zone
// disagreement across a date boundary). Use the date resolved for the page.
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { rankCandidates } from "@/lib/quick-add";

const mocked = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocked.push, replace: mocked.replace }),
  usePathname: () => "/",
}));

vi.mock("@/lib/auth", () => ({
  requireOnboardedAppUser: async () => ({ id: "test", email: "coach@example.com" }),
}));
vi.mock("@/lib/server-timezone", () => ({ getRequestToday: vi.fn() }));

import { getRequestToday } from "@/lib/server-timezone";
import { loadOnboardedDateParam } from "@/lib/page-context";
import { LayoutNav } from "@/components/layout-nav";

const originalTz = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTz;
  vi.useRealTimers();
});

describe("UI-15 stable SSR clock", () => {
  it("uses the explicit date query verbatim", async () => {
    vi.mocked(getRequestToday).mockResolvedValue("2026-08-19");
    const { selectedDate } = await loadOnboardedDateParam(Promise.resolve({ date: "2026-08-18" }));
    process.env.TZ = "Pacific/Auckland";
    render(<LayoutNav activeTab="log" selectedDate={selectedDate} />);

    expect(screen.getByRole("link", { name: /food log/i }).getAttribute("href")).toBe(
      "/?date=2026-08-18",
    );
  });

  it("uses the server day instead of recomputing the local day", async () => {
    vi.mocked(getRequestToday).mockResolvedValue("2026-08-18");
    const { selectedDate } = await loadOnboardedDateParam(Promise.resolve({}));
    // 2026-08-18T13:00Z is 2026-08-18 in UTC but 2026-08-19 in Auckland.
    process.env.TZ = "Pacific/Auckland";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-18T13:00:00Z"));

    try {
      render(<LayoutNav activeTab="log" selectedDate={selectedDate} />);
      // First render agrees with the server prop even though the browser's
      // own local day is already the 19th.
      expect(screen.getByRole("link", { name: /food log/i }).getAttribute("href")).toBe(
        "/?date=2026-08-18",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("quick-add ranking flips across an hour boundary (hazard pinned)", () => {
    const candidates = [
      {
        label: "Morning oats",
        proteinG: 10,
        carbsG: 20,
        fatG: 5,
        caloriesKcal: 200,
        source: "recent" as const,
        peakHourUtc: 7,
        habitCount: 5,
      },
      {
        label: "Late snack",
        proteinG: 10,
        carbsG: 20,
        fatG: 5,
        caloriesKcal: 200,
        source: "recent" as const,
        peakHourUtc: 22,
        habitCount: 5,
      },
    ];
    const morning = rankCandidates(candidates, {
      currentHourUtc: 7,
      referenceDate: "2026-08-18",
    }).map((c) => c.label);
    const night = rankCandidates(candidates, {
      currentHourUtc: 22,
      referenceDate: "2026-08-18",
    }).map((c) => c.label);

    expect(morning[0]).toBe("Morning oats");
    expect(night[0]).toBe("Late snack");
    expect(morning).not.toEqual(night);
  });
});
