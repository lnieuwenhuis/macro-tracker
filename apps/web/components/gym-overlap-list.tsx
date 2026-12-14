import type { GymOverlap, GymPageData, GymResolvedSlot } from "@macro-tracker/db";

import { formatMinutesAsTime } from "@/lib/formatting";

import styles from "./gym.module.css";

type Day = GymPageData["day"];
type Range = Pick<GymResolvedSlot, "startMinute" | "endMinute">;

function timeRange({ startMinute, endMinute }: Range) {
  return `${formatMinutesAsTime(startMinute)}–${formatMinutesAsTime(endMinute)}`;
}

function OverlapChart({ overlap, day }: { overlap: GymOverlap; day: Day }) {
  const friend = day.buddies.find((buddy) => buddy.user.id === overlap.buddy.id);
  if (!friend || !overlap.windows.length) return null;

  // Use the server's merged windows for the shared time, even when several slots
  // contribute or a tentative session overlaps a confirmed session.
  function intersectsWindow(slot: GymResolvedSlot) {
    return slot.status !== "skipped" && overlap.windows.some(
      (window) => window.startMinute < slot.endMinute && window.endMinute > slot.startMinute,
    );
  }
  const own = day.own.filter(intersectsWindow);
  const theirs = friend.slots.filter(intersectsWindow);
  if (!own.length || !theirs.length) return null;

  const ranges = [...own, ...theirs, ...overlap.windows];
  const start = Math.floor(Math.min(...ranges.map((slot) => slot.startMinute)) / 30) * 30;
  const end = Math.ceil(Math.max(...ranges.map((slot) => slot.endMinute)) / 30) * 30;
  const span = end - start;

  function position(range: Range) {
    return {
      left: `${((range.startMinute - start) / span) * 100}%`,
      width: `${((range.endMinute - range.startMinute) / span) * 100}%`,
    };
  }

  return (
    <div
      className={styles.chart}
      role="img"
      aria-label={`Your slots: ${own.map(timeRange).join(", ")}. ${friend.user.name}: ${theirs.map(timeRange).join(", ")}.`}
    >
      <div className={styles.axis}>
        <span>{formatMinutesAsTime(start)}</span>
        <span>{formatMinutesAsTime(start + span / 2)}</span>
        <span>{formatMinutesAsTime(end)}</span>
      </div>
      <span className={styles.legend}>You</span>
      <span className={styles.legend}>{friend.user.name}</span>
      <div className={styles.tracks}>
        {overlap.windows.map((window) => (
          <span
            key={`${window.startMinute}-${window.endMinute}-${window.tentative}`}
            className={styles.intersection}
            style={position(window)}
          />
        ))}
        {[...own, ...theirs].map((slot, index) => (
          <span
            key={slot.id}
            className={index < own.length ? styles.own : styles.buddy}
            data-tentative={slot.status === "maybe"}
            style={position(slot)}
          />
        ))}
      </div>
    </div>
  );
}

// The dashboard only receives shared windows. The schedule can also show the full slots.
export function GymOverlapList({ overlaps, day }: { overlaps: GymOverlap[]; day?: Day }) {
  if (overlaps.length === 0) return null;

  return (
    <div data-testid="gym-overlap-list">
      {overlaps.map((overlap) => (
        <div key={overlap.buddy.id} className={styles.overlap}>
          <div>
            <strong>You and {overlap.buddy.name}</strong>{" "}
            {overlap.tentative ? "might overlap" : "overlap"}{" "}
            {!day && overlap.windows.map(timeRange).join(", ")}
          </div>
          {day && (
            <>
              <OverlapChart overlap={overlap} day={day} />
              {overlap.windows.map((window) => (
                <div
                  className={styles.window}
                  key={`${window.startMinute}-${window.endMinute}-${window.tentative}`}
                >
                  <span>{timeRange(window)}</span>
                  <span>
                    {window.tentative && "Maybe · "}{window.endMinute - window.startMinute} min
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
