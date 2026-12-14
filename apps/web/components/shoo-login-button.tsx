"use client";

import { createShooAuth } from "@shoojs/auth";
import { useEffect, useState } from "react";

import styles from "./account.module.css";

type ShooLoginButtonProps = {
  shooBaseUrl: string;
  clearIdentityOnMount?: boolean;
};

const CALLBACK_PATH = "/auth/callback";

export function ShooLoginButton({
  shooBaseUrl,
  clearIdentityOnMount = false,
}: ShooLoginButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clearIdentityOnMount) {
      return;
    }

    const auth = createShooAuth({
      shooBaseUrl,
      callbackPath: CALLBACK_PATH,
      requestPii: true,
    });

    auth.clearIdentity();
  }, [clearIdentityOnMount, shooBaseUrl]);

  async function handleSignIn() {
    setPending(true);
    setError(null);

    try {
      const auth = createShooAuth({
        shooBaseUrl,
        callbackPath: CALLBACK_PATH,
        requestPii: true,
      });

      await auth.startSignIn({
        requestPii: true,
        returnTo: "/",
      });
    } catch (signInError) {
      setPending(false);
      setError(
        signInError instanceof Error
          ? signInError.message
          : "Unable to start sign-in.",
      );
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleSignIn}
        disabled={pending}
        className={styles.primary}
        aria-busy={pending}
      >
        {pending ? "Redirecting to Google..." : "Continue with Google"}
        {!pending && (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 12h17m-7-7 7 7-7 7" />
          </svg>
        )}
      </button>
      {error ? (
        <p role="alert">{error}</p>
      ) : null}
    </div>
  );
}
