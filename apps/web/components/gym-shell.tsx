"use client";

import { useOptimistic, useState } from "react";

import type {
  GymPageData,
  GymResolvedSlot,
  GymSlot,
  GymSlotStatus,
} from "@macro-tracker/db";
import {
  deleteGymSlotAction,
  inviteGymBuddyAction,
  removeGymBuddyAction,
  respondGymBuddyInviteAction,
  saveGymSlotAction,
  setGymSlotStatusAction,
} from "@/lib/actions";
import { formatMinutesAsTime, formatSelectedDate } from "@/lib/formatting";
import { useGymNowMinute } from "@/lib/gym-clock";
import { gymStatusLabel } from "@/lib/gym-time";
import { useActionRunner } from "@/lib/use-action-runner";

import { AppShell } from "./app-shell";
import { useTabsKeyboard } from "./accessible-tabs";
import { CompactModal } from "./compact-modal";
import { ConfirmDeleteButton } from "./confirm-delete-button";
import { BuddiesPanel } from "./gym-buddies-panel";
import { GymOverlapList } from "./gym-overlap-list";
import { GymSlotFormModal } from "./gym-slot-form-modal";
import { DumbbellIcon, TrashIcon, WEEKDAY_LABELS } from "./gym-ui";
import styles from "./gym.module.css";

const statuses = ["going", "maybe", "skipped", "done"] as const;

function slotTimeRange(slot: { startMinute: number; endMinute: number }) {
  return `${formatMinutesAsTime(slot.startMinute)}–${formatMinutesAsTime(slot.endMinute)}`;
}

function describeSlotSchedule(slot: GymSlot) {
  if (slot.recurrence === "weekly") {
    const weekday = WEEKDAY_LABELS[(slot.weekday ?? 1) - 1] ?? "Mon";
    return `Every ${weekday} · ${slotTimeRange(slot)}`;
  }
  return `${slot.slotDate ? formatSelectedDate(slot.slotDate) : "One-off"} · ${slotTimeRange(slot)}`;
}

type GymShellProps = {
  userEmail: string;
  canAccessAdmin: boolean;
  selectedDate: string;
  todayStr: string;
  data: GymPageData;
};

export function GymShell({
  userEmail,
  canAccessAdmin,
  selectedDate,
  todayStr,
  data,
}: GymShellProps) {
  const { run, isPending, error, clearError } = useActionRunner();
  const [activeTab, setActiveTab] = useState<"schedule" | "buddies">("schedule");
  const [pendingStatus, setPendingStatus] = useOptimistic<{
    slotId: string;
    status: GymSlotStatus;
  } | null>(null);
  const [statusChooser, setStatusChooser] = useState<GymResolvedSlot | null>(null);
  const [slotModal, setSlotModal] = useState<
    | { mode: "create" }
    | { mode: "edit"; slot: GymSlot }
    | null
  >(null);
  const [weeklyDeleteTarget, setWeeklyDeleteTarget] = useState<GymSlot | null>(null);
  const nowMinute = useGymNowMinute();

  function runAction(action: () => Promise<{ ok: boolean; error?: string }>) {
    run(action, {
      fallbackError: "Something went wrong.",
      refresh: true,
    });
  }

  function effectiveStatus(slot: GymResolvedSlot): GymSlotStatus {
    return pendingStatus?.slotId === slot.id ? pendingStatus.status : slot.status;
  }

  function handleStatusPick(slot: GymResolvedSlot, status: GymSlotStatus) {
    setStatusChooser(null);
    if (status === effectiveStatus(slot)) {
      return;
    }
    runAction(() => {
      setPendingStatus({ slotId: slot.id, status });
      return setGymSlotStatusAction({ slotId: slot.id, date: selectedDate, status });
    });
  }

  function handleDeleteSlot(slot: GymSlot) {
    setWeeklyDeleteTarget(null);
    runAction(() => deleteGymSlotAction({ id: slot.id }));
  }

  const buddyLists = data.buddies;
  const slotsById = new Map(data.slots.map((slot) => [slot.id, slot]));
  const daySlotIds = new Set(data.day.own.map((slot) => slot.id));
  const otherSlots = data.slots.filter((slot) => !daySlotIds.has(slot.id));
  const pendingInviteCount = buddyLists.pendingIncoming.length;
  const gymTabIds = ["schedule", "buddies"] as const;
  const { tabProps: gymTabProps, panelProps: gymPanelProps } = useTabsKeyboard(
    gymTabIds,
    activeTab,
    setActiveTab,
  );

  const statusLabelFor = (slot: GymResolvedSlot, status: GymSlotStatus) =>
    gymStatusLabel(status, {
      date: selectedDate,
      todayStr,
      endMinute: slot.endMinute,
      nowMinute,
    });

  function openSlot(slot?: GymSlot) {
    clearError();
    setSlotModal(slot ? { mode: "edit", slot } : { mode: "create" });
  }

  function slotActions(slot: GymSlot) {
    return (
      <div className={styles.actions}>
        <button
          type="button"
          onClick={() => openSlot(slot)}
          disabled={isPending}
          aria-label={`Edit ${slot.title}`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12.5 3.5l2 2L6 14l-2.8.8L4 12z" />
          </svg>
        </button>
        {slot.recurrence === "weekly" ? (
          <button
            type="button"
            onClick={() => setWeeklyDeleteTarget(slot)}
            disabled={isPending}
            className={styles.remove}
            aria-label={`Delete ${slot.title}`}
          >
            <TrashIcon />
          </button>
        ) : (
          <ConfirmDeleteButton
            onConfirm={() => handleDeleteSlot(slot)}
            ariaLabel={`Delete ${slot.title}`}
            disabled={isPending}
            className={styles.remove}
          >
            <TrashIcon />
          </ConfirmDeleteButton>
        )}
      </div>
    );
  }

  return (
    <>
      <AppShell
        userEmail={userEmail}
        canAccessAdmin={canAccessAdmin}
        selectedDate={selectedDate}
        title="Gym Schedule"
        activeTab="log"
        showDateNavigation
        basePath="/gym"
        showGymShortcut
        gymShortcutActive
        todayStr={todayStr}
      >
        <h1 className={styles.title}>Gym schedule</h1>
        <div role="tablist" aria-label="Gym schedule views" className={styles.tabs}>
          {gymTabIds.map((id, index) => (
            <button
              key={id}
              type="button"
              role="tab"
              onClick={() => setActiveTab(id)}
              {...gymTabProps(id, index, "gym-views")}
            >
              {id === "schedule" ? "Schedule" : "Buddies"}
              {id === "buddies" && pendingInviteCount > 0 ? (
                <span className={styles.count}>
                  {pendingInviteCount}<span className="sr-only"> pending invites</span>
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {error && !slotModal ? (
          <p className="mb-4 text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}

        {activeTab === "schedule" ? (
          <div {...gymPanelProps("schedule", "gym-views")} className={styles.schedule}>
            <section className={styles.today}>
              <div className={styles.between}>
                <h2 className={styles.heading}>Your slots</h2>
                <button
                  type="button"
                  onClick={() => openSlot()}
                  disabled={isPending}
                  className={styles.add}
                >
                  <span aria-hidden="true">+</span> Add slot
                </button>
              </div>

              {data.day.own.length === 0 ? (
                <div className={styles.empty}>
                  <DumbbellIcon />
                  <p>No gym time planned this day.</p>
                  <span>Use Add slot to set a one-off or weekly session.</span>
                </div>
              ) : (
                data.day.own.map((slot) => {
                  const status = effectiveStatus(slot);
                  const source = slotsById.get(slot.id);
                  return (
                    <article key={slot.id} className={styles.session}>
                      <div className={styles.between}>
                        <div>
                          <h3 className={styles.name}>{slot.title}</h3>
                          <p className={styles.time}>
                            {slotTimeRange(slot)}
                            {slot.recurrence === "weekly" ? " · Weekly" : ""}
                          </p>
                        </div>
                        {source && slotActions(source)}
                      </div>
                      {slot.description && (
                        <p className={styles.note}>{slot.description}</p>
                      )}
                      <div className={styles.statusBar} role="group" aria-label={`${slot.title} status`}>
                        {statuses.map((choice) => {
                          const active = status === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              aria-pressed={active}
                              aria-label={active ? `Change status for ${slot.title}, ${statusLabelFor(slot, choice)}` : undefined}
                              aria-haspopup={active ? "dialog" : undefined}
                              disabled={isPending}
                              onClick={() =>
                                active ? setStatusChooser(slot) : handleStatusPick(slot, choice)
                              }
                            >
                              {choice === "skipped" && !active ? "Skip" : statusLabelFor(slot, choice)}
                            </button>
                          );
                        })}
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            <div className={styles.shared}>
              <section>
                <h2 className={styles.heading}>Buddy overlap</h2>
                {data.overlaps.length > 0 ? (
                  <GymOverlapList overlaps={data.overlaps} day={data.day} />
                ) : (
                  <p className={styles.hint}>
                    {buddyLists.accepted.length
                      ? "No shared sessions of 30 minutes or more on this day."
                      : "Connect with a buddy to see when you can train together."}
                  </p>
                )}
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => {
                    setActiveTab("buddies");
                    document.getElementById("gym-views-tab-buddies")?.focus();
                  }}
                >
                  {pendingInviteCount > 0 ? "Review invites" : "Gym buddies"}
                  <span aria-hidden="true">→</span>
                </button>
              </section>

              {data.day.buddies.map((buddy) => (
                <section key={buddy.user.id}>
                  <h3 className={styles.name}>{buddy.user.name}</h3>
                  {buddy.slots.length === 0 ? (
                    <p className={styles.hint}>No gym time planned this day.</p>
                  ) : (
                    buddy.slots.map((slot) => (
                      <article key={slot.id} className={styles.row}>
                        <div>
                          <p className={styles.name}>{slot.title}</p>
                          <p className={styles.time}>{slotTimeRange(slot)}</p>
                        </div>
                        <span className={styles.status} data-status={slot.status}>
                          {statusLabelFor(slot, slot.status)}
                        </span>
                      </article>
                    ))
                  )}
                </section>
              ))}
            </div>

            {otherSlots.length > 0 && (
              <section className={styles.other}>
                <h2 className={styles.heading}>Other days</h2>
                {otherSlots.map((slot) => (
                  <article key={slot.id} className={styles.row}>
                    <div>
                      <h3 className={styles.name}>{slot.title}</h3>
                      <p className={styles.time}>{describeSlotSchedule(slot)}</p>
                    </div>
                    {slotActions(slot)}
                  </article>
                ))}
              </section>
            )}
          </div>
        ) : (
          <div {...gymPanelProps("buddies", "gym-views")}>
            <BuddiesPanel
              lists={buddyLists}
              day={data.day}
              overlaps={data.overlaps}
              friendCode={data.friendCode}
              isPending={isPending}
              onInvite={(identifier, done) => {
                run(() => inviteGymBuddyAction({ identifier }), {
                  fallbackError: "Something went wrong.",
                  refresh: true,
                  onSuccess: (result) =>
                    done(result.result === "accepted"
                      ? "You're now gym buddies!"
                      : "Invite sent."),
                });
              }}
              onRespond={(buddyId, accept) =>
                runAction(() => respondGymBuddyInviteAction({ buddyId, accept }))
              }
              onRemove={(buddyId) =>
                runAction(() => removeGymBuddyAction({ buddyId }))
              }
            />
          </div>
        )}
      </AppShell>

      {statusChooser ? (
        <CompactModal
          ariaLabel="Change slot status"
          title={statusChooser.title}
          onClose={() => setStatusChooser(null)}
        >
          <div className="space-y-2">
            {statuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => handleStatusPick(statusChooser, status)}
                className={styles.option}
                aria-pressed={effectiveStatus(statusChooser) === status}
              >
                {status === "skipped"
                  ? `Skip ${selectedDate === todayStr ? "today" : "this day"}`
                  : statusLabelFor(statusChooser, status)}
                {effectiveStatus(statusChooser) === status && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </CompactModal>
      ) : null}

      {slotModal ? (
        <GymSlotFormModal
          mode={slotModal.mode}
          selectedDate={selectedDate}
          slot={slotModal.mode === "edit" ? slotModal.slot : null}
          isPending={isPending}
          saveError={error}
          onClose={() => {
            setSlotModal(null);
            clearError();
          }}
          onSubmit={(input) => {
            run(() => saveGymSlotAction(input), {
              fallbackError: "Could not save your slot. Please try again.",
              refresh: true,
              onSuccess: () => setSlotModal(null),
            });
          }}
        />
      ) : null}

      {weeklyDeleteTarget ? (
        <CompactModal
          ariaLabel="Delete weekly slot"
          title="Delete weekly slot?"
          onClose={() => setWeeklyDeleteTarget(null)}
        >
          <p className="text-sm text-[var(--color-muted-strong)]">
            This removes <strong>{weeklyDeleteTarget.title}</strong> every week,
            along with its day statuses. To skip just one day, use the
            slot&rsquo;s status instead.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWeeklyDeleteTarget(null)}
              className={styles.secondary}
            >
              Keep it
            </button>
            <button
              type="button"
              onClick={() => handleDeleteSlot(weeklyDeleteTarget)}
              disabled={isPending}
              className={styles.danger}
            >
              Delete series
            </button>
          </div>
        </CompactModal>
      ) : null}
    </>
  );
}
