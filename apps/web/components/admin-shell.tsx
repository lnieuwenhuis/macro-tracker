"use client";

import type { AdminRole } from "@macro-tracker/db";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import styles from "./admin-pace.module.css";

type AdminShellProps = {
  userEmail: string;
  role: AdminRole;
  children: ReactNode;
};

function getRoleLabel(role: AdminRole) {
  return role === "owner" ? "Owner" : role === "admin" ? "Admin" : "User";
}

export type AdminNavLink = { href: string; label: string };

function isNavMatch(pathname: string, href: string) {
  return pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
}

// Flat navigation shows one active item: the longest matching href wins, so
// /admin/barcodes/review highlights only the Review Queue, not Barcodes too.
export function getActiveAdminHref(pathname: string, links: AdminNavLink[]) {
  let active: string | null = null;
  for (const link of links) {
    if (
      isNavMatch(pathname, link.href) &&
      (active === null || link.href.length > active.length)
    ) {
      active = link.href;
    }
  }
  return active;
}

function pageTitle(pathname: string) {
  if (pathname.startsWith("/admin/users/")) return "Account details";
  if (pathname.startsWith("/admin/audit/")) return "Audit event";
  if (pathname === "/admin/barcodes/review") return "Review queue";
  if (pathname.startsWith("/admin/barcodes/")) return "Barcode record";
  if (pathname === "/admin/ai-benchmark") return "Photo benchmark";
  if (pathname === "/admin/audit") return "Audit log";
  if (pathname === "/admin/barcodes") return "Barcode catalogue";
  return "Accounts";
}

export function AdminShell({ userEmail, role, children }: AdminShellProps) {
  const pathname = usePathname();
  const links = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/barcodes", label: "Barcodes" },
    { href: "/admin/barcodes/review", label: "Review Queue" },
    { href: "/admin/ai-benchmark", label: "AI Benchmark" },
    ...(role === "owner" ? [{ href: "/admin/audit", label: "Audit" }] : []),
  ];

  const activeHref = getActiveAdminHref(pathname, links);

  return (
    <main className={styles.workspace}>
      <div className={styles.frame}>
        <header className={styles.masthead}>
          <Link prefetch={false} href="/" className={styles.back}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
            Back to app
          </Link>
          <div className={styles.account}>
            <span className={styles.email}>{userEmail}</span>
            <span className={styles.role}>{getRoleLabel(role)}</span>
            <form action="/api/auth/logout" method="post">
              <button type="submit">Sign out</button>
            </form>
          </div>
        </header>

        <div className={styles.layout}>
          <nav className={styles.nav} aria-label="Administration">
            {links.map((link) => (
              <Link
                prefetch={false}
                key={link.href}
                href={link.href}
                aria-current={activeHref === link.href ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className={styles.content}>
            <div className={styles.brand}>
              <svg
                aria-hidden="true"
                width="26"
                height="20"
                viewBox="0 0 35 28"
                fill="currentColor"
              >
                <path d="M0 25 10 3h7L7 25zm10 0L20 3h7L17 25zm10 0 9-20 6 20z" />
              </svg>
              Macro Tracker Admin
            </div>
            <h1 className={styles.title}>
              {pathname === "/admin" ? "Operations Panel" : pageTitle(pathname)}
            </h1>
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
