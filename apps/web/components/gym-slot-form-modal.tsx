"use client";

import { getISODay, parseISO } from "date-fns";
import { type FormEvent, useState } from "react";

import type { GymSlot } from "@macro-tracker/db";
import { minutesToTimeInput, timeInputToMinutes } from "@/lib/gym-time";

import { CompactModal } from "./compact-modal";
import { WEEKDAY_LABELS } from "./gym-ui";
import styles from "./gym.module.css";

type GymSlotFormModalProps = {
  mode: "create" | "edit";
  slot: GymSlot | null;
  selectedDate: string;
  saveError: string | null;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (input: {
    id?: string;
    title: string;
    description: string | null;
    recurrence: "once" | "weekly";
    slotDate?: string | null;
    weekday?: number | null;
    startMinute: number;
    endMinute: number;
  }) => void;
};

export function GymSlotFormModal({
  mode,
  slot,
  selectedDate,
  saveError,
  isPending,
  onClose,
  onSubmit,
}: GymSlotFormModalProps) {
  const [title, setTitle] = useState(slot?.title ?? "");
  const [description, setDescription] = useState(slot?.description ?? "");
  const [recurrence, setRecurrence] = useState<"once" | "weekly">(
    slot?.recurrence ?? "weekly",
  );
  const [slotDate, setSlotDate] = useState(slot?.slotDate ?? selectedDate);
  const [weekday, setWeekday] = useState(slot?.weekday ?? getISODay(parseISO(selectedDate)));
  const [startTime, setStartTime] = useState(
    slot ? minutesToTimeInput(slot.startMinute) : "17:00",
  );
  const [endTime, setEndTime] = useState(
    slot ? minutesToTimeInput(slot.endMinute) : "18:00",
  );
  const [formError, setFormError] = useState<string | null>(null);

  const occurrenceChanged =
    mode === "edit" &&
    slot !== null &&
    (slot.recurrence === "weekly"
      ? weekday !== slot.weekday
      : slotDate !== slot.slotDate);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isPending) return;
    setFormError(null);
    const startMinute = timeInputToMinutes(startTime, "start");
    const endMinute = timeInputToMinutes(endTime, "end");
    if (startMinute >= endMinute) {
      setFormError("Set an end time after the start, up to midnight.");
      return;
    }
    if (recurrence === "once" && !slotDate) {
      setFormError("Pick a date for the one-off slot.");
      return;
    }
    onSubmit({
      ...(slot ? { id: slot.id } : {}),
      title: title.trim() || "Gym",
      description: description.trim() || null,
      recurrence,
      slotDate: recurrence === "once" ? slotDate : null,
      weekday: recurrence === "weekly" ? weekday : null,
      startMinute,
      endMinute,
    });
  }

  return (
    <CompactModal
      ariaLabel={mode === "create" ? "Add gym slot" : "Edit gym slot"}
      title={mode === "create" ? "Add gym slot" : "Edit gym slot"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        <label className="block">
          <span className={styles.label}>Title</span>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Gym"
            maxLength={100}
            className={styles.input}
          />
        </label>

        <label className="block">
          <span className={styles.label}>
            Description <span className="font-normal">(private)</span>
          </span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            maxLength={500}
            className={`${styles.input} resize-none`}
          />
        </label>

        <fieldset>
          <legend className={styles.label}>Repeats</legend>
          <div className={styles.segment}>
            {([
              { id: "weekly", label: "Every week" },
              { id: "once", label: "One day" },
            ] as const).map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={mode === "edit"}
                onClick={() => setRecurrence(option.id)}
                aria-pressed={recurrence === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        {recurrence === "weekly" ? (
          <fieldset>
            <legend className={styles.label}>Day of the week</legend>
            <div className={styles.week}>
              {WEEKDAY_LABELS.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setWeekday(index + 1)}
                  aria-pressed={weekday === index + 1}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <label className="block min-w-0">
            <span className={styles.label}>Date</span>
            <input
              type="date"
              value={slotDate}
              onChange={(event) => setSlotDate(event.target.value)}
              className={styles.input}
            />
          </label>
        )}

        <div className={styles.times}>
          <label>
            <span className={styles.label}>From</span>
            <input
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              required
              className={styles.input}
            />
          </label>
          <label>
            <span className={styles.label}>Until</span>
            <input
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              required
              className={styles.input}
            />
          </label>
        </div>

        {occurrenceChanged ? (
          <p className="text-xs text-[var(--color-danger)]">
            Moving this slot to another day resets its day statuses.
          </p>
        ) : null}
        {formError || saveError ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {formError || saveError}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button type="button" onClick={onClose} className={styles.secondary}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className={styles.primary}
          >
            {mode === "create" ? "Add slot" : "Save changes"}
          </button>
        </div>
      </form>
    </CompactModal>
  );
}
