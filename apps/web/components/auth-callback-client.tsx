"use client";

import { createShooAuth } from "@shoojs/auth";
import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./account.module.css";
import { PaceMark } from "./pace-brand";

type AuthCallbackClientProps = {
  shooBaseUrl: string;
};

export function AuthCallbackClient({
  shooBaseUrl,
}: AuthCallbackClientProps) {
  const [message, setMessage] = useState("Finishing sign-in...");

  useEffect(() => {
    let cancelled = false;

    async function resetDevServiceWorkers() {
      if (
        process.env.NODE_ENV === "production" ||
        typeof window === "undefined" ||
        !("serviceWorker" in navigator)
      ) {
        return;
      }

      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map((registration) => registration.unregister()),
      );

      if ("caches" in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
      }
    }

    async function completeSignIn() {
      const auth = createShooAuth({
        shooBaseUrl,
        callbackPath: "/auth/callback",
        requestPii: true,
      });

      try {
        const tokenResponse = await auth.finishSignIn({
          redirectAfter: false,
          consumeReturnTo: false,
        });

        if (!tokenResponse?.id_token) {
          throw new Error("Shoo did not return an id_token.");
        }

        const response = await fetch("/api/auth/shoo/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            idToken: tokenResponse.id_token,
          }),
        });

        const payload = (await response.json()) as { code?: string };

        if (!response.ok) {
          auth.clearIdentity();
          const code = payload.code ?? "login_failed";
          await resetDevServiceWorkers();
          window.location.replace(`/login?error=${encodeURIComponent(code)}`);
          return;
        }

        auth.clearIdentity();
        await resetDevServiceWorkers();
        window.location.replace("/");
      } catch (error) {
        auth.clearIdentity();

        if (!cancelled) {
          setMessage(
            error instanceof Error ? error.message : "Unable to sign you in.",
          );
        }
      }
    }

    completeSignIn();

    return () => {
      cancelled = true;
    };
  }, [shooBaseUrl]);

  return (
    <main className={`${styles.page} ${styles.authPage}`}>
      <div className={styles.auth}>
        <PaceMark className={styles.mark} />
        <h1>Macro Tracker</h1>
        <p role="status">{message}</p>
        <Link
          prefetch={false}
          href="/login"
          className={`${styles.link} mt-5`}
        >
          <span aria-hidden="true">←</span>
          Back to login
        </Link>
      </div>
    </main>
  );
}
