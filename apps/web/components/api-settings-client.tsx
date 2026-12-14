"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";

import {
  createApiTokenAction,
  revokeApiTokenAction,
  type CreateApiTokenActionState,
} from "@/lib/api-token-actions";
import type { ApiScope, ApiTokenRecord } from "@macro-tracker/db";

import { useHydrated } from "@/lib/use-hydrated";

import styles from "./account.module.css";
import { ConfirmSubmitButton } from "./confirm-delete-button";
import { PaceBrand } from "./pace-brand";

type ApiSettingsClientProps = {
  tokens: ApiTokenRecord[];
  scopes: ApiScope[];
};

const scopeLabels: Record<ApiScope, string> = {
  "read:account": "Read account",
  "read:daily": "Read daily logs",
  "write:daily": "Write daily logs",
  "read:foods": "Read foods",
  "write:foods": "Write foods",
  "read:templates": "Read templates",
  "write:templates": "Write templates",
  "read:recipes": "Read recipes",
  "write:recipes": "Write recipes",
  "read:weight": "Read weight",
  "write:weight": "Write weight",
  "read:goals": "Read goals",
  "write:goals": "Write goals",
  "read:stats": "Read stats",
};

const allPresetScopes = Object.keys(scopeLabels) as ApiScope[];

export const API_TOKEN_PRESETS = [
  {
    id: "read_only_dashboard",
    label: "Read-only dashboard",
    name: "Read-only dashboard",
    expires: "90",
    scopes: [
      "read:account",
      "read:daily",
      "read:foods",
      "read:templates",
      "read:recipes",
      "read:weight",
      "read:goals",
      "read:stats",
    ],
  },
  {
    id: "shortcut_logger",
    label: "Shortcut logger",
    name: "Shortcut logger",
    expires: "90",
    scopes: [
      "read:account",
      "read:daily",
      "write:daily",
      "read:foods",
      "read:templates",
      "read:recipes",
      "read:goals",
      "read:stats",
    ],
  },
  {
    id: "full_automation",
    label: "Full automation",
    name: "Full automation",
    expires: "never",
    scopes: allPresetScopes,
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  name: string;
  expires: "90" | "never";
  scopes: readonly ApiScope[];
}>;

const initialState: CreateApiTokenActionState = {};

export function getVisibleApiTokens(
  tokens: ApiTokenRecord[],
  stateRecord?: ApiTokenRecord,
) {
  if (!stateRecord) {
    return tokens;
  }
  if (tokens.some((token) => token.id === stateRecord.id)) {
    return tokens;
  }

  return [stateRecord, ...tokens];
}

// Stable server-agreeing render first: the same instant formats 10:00 in UTC
// and 12:00 in Europe/Amsterdam, so rendering local time during SSR can
// disagree with hydration. The initial markup uses a pinned en-US/UTC
// rendering; the browser-local rendering is applied after hydration.
// The stable UTC formatter is built once (Intl constructors are costly).
// The local formatter is built per call so it always reflects the viewer's
// current zone instead of the zone pinned at module load.
// dateStyle/timeStyle cannot be combined with timeZoneName, so the fields
// are spelled out to keep the same shape with an explicit zone suffix.
const stableTokenDateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function formatStableTokenDate(value: string | null) {
  if (!value) {
    return "Never";
  }

  return stableTokenDateFormat.format(new Date(value));
}

function formatLocalTokenDate(value: string | null) {
  if (!value) {
    return "Never";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(value));
}

export function ApiSettingsClient({ tokens, scopes }: ApiSettingsClientProps) {
  const [state, formAction, pending] = useActionState(
    createApiTokenAction,
    initialState,
  );
  const [tokenName, setTokenName] = useState("");
  const [expires, setExpires] = useState<"90" | "never">("90");
  const [selectedScopes, setSelectedScopes] = useState<ApiScope[]>(scopes);
  // False during SSR and the first client render (which must match SSR);
  // flips after hydration so dates can show in the viewer's own zone.
  const hydrated = useHydrated();
  const formatDate = hydrated ? formatLocalTokenDate : formatStableTokenDate;
  const visibleTokens = useMemo(
    () => getVisibleApiTokens(tokens, state.record),
    [state.record, tokens],
  );
  const availableScopes = useMemo(() => new Set(scopes), [scopes]);

  const revealRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.token) revealRef.current?.focus();
  }, [state.token]);

  function applyPreset(preset: (typeof API_TOKEN_PRESETS)[number]) {
    setTokenName(preset.name);
    setExpires(preset.expires);
    setSelectedScopes(
      preset.scopes.filter((scope) => availableScopes.has(scope)),
    );
  }

  function toggleScope(scope: ApiScope) {
    setSelectedScopes((current) =>
      current.includes(scope)
        ? current.filter((item) => item !== scope)
        : [...current, scope],
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center">
          <PaceBrand />
        </Link>
        <Link href="/docs/api" prefetch={false} className={styles.link}>
          API docs <span aria-hidden="true">→</span>
        </Link>
      </header>
      <div className={styles.title}>
        <span className={styles.caption}>Settings</span>
        <h1>API access</h1>
        <p>Give each app its own token and choose which data it can read or change.</p>
        {visibleTokens.length > 0 ? (
          <div className="min-[900px]:hidden">
            <a href="#tokens" className={styles.link}>
              Manage tokens <span aria-hidden="true">↓</span>
            </a>
          </div>
        ) : null}
      </div>

      {state.token ? (
        <section className={styles.reveal}>
          <h2 className={styles.sectionTitle} ref={revealRef} tabIndex={-1}>New token</h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Copy this now. It will not be shown again.
          </p>
          <p className="mt-3 select-all break-all font-mono">{state.token}</p>
        </section>
      ) : null}

      <div className={styles.columns}>
        <form action={formAction} className="space-y-5">
          <h2 className={styles.sectionTitle}>Create a token</h2>
          <fieldset>
            <legend className={styles.caption}>Presets</legend>
            <div className="mt-2 grid gap-2 min-[450px]:grid-cols-3">
              {API_TOKEN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={styles.choice}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="token-name" className={styles.caption}>Token name</label>
            <input
              id="token-name"
              name="name"
              required
              maxLength={80}
              value={tokenName}
              onChange={(event) => setTokenName(event.target.value)}
              placeholder="iPhone shortcut"
              className={styles.field}
            />
          </div>

          <fieldset>
            <legend className={styles.caption}>Expiry</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className={styles.choice}>
                <input
                  type="radio"
                  name="expires"
                  value="90"
                  checked={expires === "90"}
                  onChange={() => setExpires("90")}
                />
                90 days
              </label>
              <label className={styles.choice}>
                <input
                  type="radio"
                  name="expires"
                  value="never"
                  checked={expires === "never"}
                  onChange={() => setExpires("never")}
                />
                Never expires
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className={`${styles.caption} mb-2`}>
              Permissions · {selectedScopes.length}/{scopes.length}
            </legend>
            <div className={styles.permissions}>
              {scopes.map((scope) => (
                <label key={scope} className={styles.choice}>
                  <input
                    name="scopes"
                    type="checkbox"
                    value={scope}
                    checked={selectedScopes.includes(scope)}
                    onChange={() => toggleScope(scope)}
                  />
                  {scopeLabels[scope]}
                </label>
              ))}
            </div>
          </fieldset>

          {state.ok === false ? (
            <p className={styles.error} role="alert">{state.error}</p>
          ) : null}

          <button type="submit" disabled={pending} className={styles.primary}>
            {pending ? "Creating..." : "Create token"}
          </button>
        </form>

        <section className="space-y-5 scroll-mt-[calc(20px+env(safe-area-inset-top))]" id="tokens">
          <h2 className={styles.sectionTitle}>Tokens</h2>
          {visibleTokens.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">No API tokens yet.</p>
          ) : (
            visibleTokens.map((token) => (
              <article key={token.id} className="space-y-3 border-t border-[var(--color-border)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold">{token.name}</h3>
                    <p className="font-mono text-sm text-[var(--color-muted)]">
                      {token.tokenPrefix}...
                    </p>
                  </div>
                  {token.revokedAt ? (
                    <span className={styles.caption}>Revoked</span>
                  ) : (
                    <form action={revokeApiTokenAction}>
                      <input type="hidden" name="tokenId" value={token.id} />
                      <ConfirmSubmitButton
                        confirmLabel="Tap again to revoke"
                        className={styles.dangerAction}
                        armedClassName={styles.dangerAction}
                      >
                        Revoke
                      </ConfirmSubmitButton>
                    </form>
                  )}
                </div>
                <div className="space-y-1 text-sm tabular-nums text-[var(--color-muted)]">
                  <p>Created {formatDate(token.createdAt)}</p>
                  <p>Last used {formatDate(token.lastUsedAt)}</p>
                  <p>Expires {formatDate(token.expiresAt)}</p>
                </div>
                <div className={styles.scopes}>
                  {token.scopes.map((scope) => <code key={scope}>{scope}</code>)}
                </div>
              </article>
            ))
          )}
          <aside className="space-y-2 border-t border-[var(--color-border)] pt-4">
            <p className={styles.caption}>Token format</p>
            <code className="text-sm">Authorization: Bearer mtk_v1_...</code>
            <p className="text-sm text-[var(--color-muted)]">
              Send this header with each request. Keep the token private.
            </p>
          </aside>
        </section>
      </div>
    </main>
  );
}
