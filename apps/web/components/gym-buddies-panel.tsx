"use client";

import { type FormEvent, useState } from "react";

import type { GymPageData } from "@macro-tracker/db";
import { formatFriendCode } from "@/lib/gym-time";

import { ConfirmDeleteButton } from "./confirm-delete-button";
import { GymOverlapList } from "./gym-overlap-list";
import { TrashIcon } from "./gym-ui";
import styles from "./gym.module.css";

type BuddiesPanelProps = {
  lists: GymPageData["buddies"];
  day: GymPageData["day"];
  overlaps: GymPageData["overlaps"];
  friendCode: string;
  isPending: boolean;
  onInvite: (identifier: string, done: (message: string) => void) => void;
  onRespond: (buddyId: string, accept: boolean) => void;
  onRemove: (buddyId: string) => void;
};

export function BuddiesPanel({
  lists,
  day,
  overlaps,
  friendCode,
  isPending,
  onInvite,
  onRespond,
  onRemove,
}: BuddiesPanelProps) {
  const [identifier, setIdentifier] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [showDeclined, setShowDeclined] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");

  function handleInvite(event: FormEvent) {
    event.preventDefault();
    const trimmed = identifier.trim();
    if (isPending || !trimmed) {
      return;
    }
    setNotice(null);
    onInvite(trimmed, (message) => {
      setIdentifier("");
      setNotice(message);
    });
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(formatFriendCode(friendCode));
      setCopyMessage("Copied!");
    } catch {
      setCopyMessage("Select the code to copy it manually.");
    }
  }

  return (
    <div className={styles.buddies}>
      <div className={styles.column}>
        {lists.pendingIncoming.length > 0 ? (
          <section>
            <h2 className={styles.heading}>Invites for you</h2>
            <p className={styles.hint}>
              Declining blocks future invites until you unblock that person.
            </p>
            <div className="mt-1">
              {lists.pendingIncoming.map((invite) => (
                <div
                  key={invite.id}
                  className={`${styles.row} flex-wrap`}
                >
                  <p className={styles.name}>
                    {invite.user.name}
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => onRespond(invite.id, true)}
                      disabled={isPending}
                      className={styles.primary}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespond(invite.id, false)}
                      disabled={isPending}
                      className={styles.secondary}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <h2 className={styles.heading}>Your buddies</h2>
          <div className="mt-1">
            {lists.accepted.length === 0 ? (
              <div className={styles.empty}>
                No gym buddies yet. Invite someone with their email or friend code.
              </div>
            ) : (
              lists.accepted.map((buddy) => (
                <div
                  key={buddy.id}
                  className={styles.row}
                >
                  <p className={styles.name}>
                    {buddy.user.name}
                  </p>
                  <ConfirmDeleteButton
                    onConfirm={() => onRemove(buddy.id)}
                    ariaLabel={`Remove ${buddy.user.name}`}
                    disabled={isPending}
                  >
                    <TrashIcon />
                  </ConfirmDeleteButton>
                </div>
              ))
            )}
          </div>
        </section>

        {overlaps.length > 0 && (
          <section>
            <h2 className={styles.heading}>Buddy overlap</h2>
            <GymOverlapList overlaps={overlaps} day={day} />
          </section>
        )}
      </div>

      <div className={styles.column}>
        <section>
          <h2 className={styles.heading}>Your friend code</h2>
          <div className={styles.friendCode}>
            <p data-testid="gym-friend-code">{formatFriendCode(friendCode)}</p>
            <button
              type="button"
              onClick={handleCopyCode}
              className={styles.secondary}
              aria-label="Copy your friend code"
            >
              Copy
            </button>
          </div>
          {copyMessage && <p className={styles.hint} role="status">{copyMessage}</p>}
        </section>

        <section>
          <h2 className={styles.heading}>Invite a buddy</h2>
          <p className={styles.hint}>Buddies see your slot titles, times and status. Descriptions stay private.</p>
          <form onSubmit={handleInvite} className={`mt-4 ${styles.form}`}>
            <label>
              <span className={styles.label}>Email address or friend code</span>
              <input
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="name@example.com or AB23-CD45"
                aria-label="Buddy email address or friend code"
                className={styles.input}
              />
            </label>
            <button
              type="submit"
              disabled={isPending || identifier.trim().length === 0}
              className={styles.primary}
            >
              Invite
            </button>
          </form>
          {notice && <p className="mt-2 text-sm text-[var(--color-success)]" role="status">{notice}</p>}
        </section>

        {lists.pendingOutgoing.length > 0 ? (
          <section>
            <h2 className={styles.heading}>Sent invites</h2>
            <div className="mt-1">
              {lists.pendingOutgoing.map((invite) => (
                <div
                  key={invite.id}
                  className={styles.row}
                >
                  <p className={styles.name}>
                    {formatFriendCode(invite.identifier)}
                  </p>
                  <ConfirmDeleteButton
                    onConfirm={() => onRemove(invite.id)}
                    ariaLabel={`Cancel invite to ${formatFriendCode(invite.identifier)}`}
                    disabled={isPending}
                  >
                    <TrashIcon />
                  </ConfirmDeleteButton>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {lists.declined.length > 0 ? (
          <section>
            <button
              type="button"
              onClick={() => setShowDeclined((value) => !value)}
              className={styles.link}
              aria-expanded={showDeclined}
            >
              Declined
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={showDeclined ? "rotate-180 transition" : "transition"}
              >
                <path d="M3 5l3 3 3-3" />
              </svg>
            </button>
            {showDeclined ? (
              <div className="mt-1">
                {lists.declined.map((entry) => (
                  <div
                    key={entry.id}
                    className={styles.row}
                  >
                    <p className={styles.name}>
                      {entry.user.name}
                    </p>
                    <ConfirmDeleteButton
                      onConfirm={() => onRemove(entry.id)}
                      ariaLabel={`Unblock ${entry.user.name}`}
                      title="Lets them invite you again"
                      disabled={isPending}
                    >
                      <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="9" cy="9" r="6.5" />
                        <path d="M6.5 9h5" />
                      </svg>
                    </ConfirmDeleteButton>
                  </div>
                ))}
                <p className={styles.hint}>
                  People you declined can&rsquo;t invite you again unless you
                  remove them from this list.
                </p>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
