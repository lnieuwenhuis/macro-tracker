import Link from "next/link";
import { redirect } from "next/navigation";

import styles from "@/components/account.module.css";
import { PaceMark } from "@/components/pace-brand";
import { ShooLoginButton } from "@/components/shoo-login-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentSessionUser } from "@/lib/auth";
import { getLoginErrorMessage } from "@/lib/login-errors";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    loggedOut?: string;
  }>;
};

const shooBaseUrl =
  process.env.NEXT_PUBLIC_SHOO_BASE_URL ??
  process.env.SHOO_BASE_URL ??
  "https://shoo.dev";

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const sessionUser = await getCurrentSessionUser();
  if (sessionUser) {
    redirect("/");
  }

  const params = await searchParams;
  const clearIdentityOnMount = params.loggedOut === "1";
  const errorMessage = getLoginErrorMessage(params.error);
  const loggedOut = clearIdentityOnMount;

  return (
    <main className={`${styles.page} ${styles.authPage}`}>
      <header className={styles.header}>
        <Link className={styles.link} href="/" prefetch={false}>
          <span aria-hidden="true">←</span> Home
        </Link>
        <ThemeToggle />
      </header>
      <div className={styles.auth}>
        <PaceMark className={styles.mark} />
        <h1>Macro Tracker</h1>
        <p>Sign in to access your food log, recipes and daily goals.</p>

        {loggedOut ? <p role="status">You have been signed out.</p> : null}
        {errorMessage ? <p role="alert">{errorMessage}</p> : null}

        <div className="mt-7">
          <ShooLoginButton
            shooBaseUrl={shooBaseUrl}
            clearIdentityOnMount={clearIdentityOnMount}
          />
        </div>
      </div>
    </main>
  );
}
