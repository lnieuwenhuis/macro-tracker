import type {
  AdminAuditEvent,
  AdminPagination,
  AdminRole,
  FoodProduct,
} from "@macro-tracker/db";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import styles from "./admin-pace.module.css";

// Built once: constructing an Intl formatter is costly relative to formatting with one, and this runs per table row.
const adminTimestampFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatAdminTimestamp(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return adminTimestampFormat.format(date);
}

export function AdminRoleBadge({ role }: { role: AdminRole }) {
  return (
    <span className={styles.tag} data-role={role}>
      {role}
    </span>
  );
}

export function AdminNotice({
  tone = "info",
  children,
}: {
  tone?: "info" | "success" | "error";
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={styles.notice}
      data-tone={tone}
    >
      {children}
    </div>
  );
}

export function AdminStatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <dl className={styles.stat}>
      <dt>{label}</dt>
      <dd>
        {value}
        {sub ? <small>{sub}</small> : null}
      </dd>
    </dl>
  );
}

export function AdminSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function AdminAuditEventCard({
  event,
  layout = "compact",
}: {
  event: AdminAuditEvent;
  layout?: "compact" | "wide";
}) {
  const contentClass =
    layout === "wide"
      ? "flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
      : "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between";

  return (
    <div className={styles.rule}>
      <div className={contentClass}>
        <div>
          <Link
            prefetch={false}
            href={`/admin/audit/${event.id}`}
            className="inline-flex min-h-11 items-center font-semibold text-[var(--color-ink)] underline-offset-4 hover:underline"
          >
            {event.action}
          </Link>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {event.actorEmail ?? "Unknown user"} on {event.targetType}{" "}
            <span className="font-mono text-xs">{event.targetId}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminRoleBadge role={event.actorRole} />
          <span className="text-xs text-[var(--color-muted)]">
            {formatAdminTimestamp(event.createdAt)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AdminBarcodeProductRow({
  product,
  detail = "compact",
  timestamp = "created",
}: {
  product: FoodProduct;
  detail?: "compact" | "full";
  timestamp?: "created" | "updated";
}) {
  const timestampValue = timestamp === "updated" ? product.updatedAt : product.createdAt;

  return (
    <tr>
      <td>
        <Link
          prefetch={false}
          href={`/admin/barcodes/${product.id}`}
          className="font-semibold text-[var(--color-ink)] underline-offset-4 hover:underline"
        >
          {product.name}
        </Link>
        {detail === "full" && product.brand ? (
          <p className="mt-1 text-xs text-[var(--color-muted)]">{product.brand}</p>
        ) : null}
      </td>
      <td data-label="Barcode" className="font-mono text-xs">
        {product.barcode}
      </td>
      <td data-label="Source">
        <div>
          <span>{product.sourceProvider ?? product.source}</span>
          {detail === "full" && product.sourceConfidence != null ? (
            <span className="ml-1 text-xs">
              ({Math.round(product.sourceConfidence * 100)}%)
            </span>
          ) : null}
          {detail === "full" && product.submittedByUserId ? (
            <p className="mt-1 font-mono text-[10px]">{product.submittedByUserId}</p>
          ) : null}
        </div>
      </td>
      <td data-label="Status">
        <span className={styles.tag} data-status={product.deletedAt ? "deleted" : "active"}>
          {product.deletedAt ? "deleted" : "active"}
        </span>
      </td>
      <td data-label={timestamp === "updated" ? "Updated" : "Created"}>
        {formatAdminTimestamp(timestampValue)}
      </td>
    </tr>
  );
}

export function AdminFilterInput({ className = "", ...props }: ComponentProps<"input">) {
  return (
    <input
      aria-label={props.placeholder}
      {...props}
      className={`${styles.control}${className ? ` ${className}` : ""}`}
    />
  );
}

export function AdminFilterSelect({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <select {...props} className={`${styles.control}${className ? ` ${className}` : ""}`} />
  );
}

export function AdminFilterSubmitButton({
  className = "",
  children = "Apply",
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      {...props}
      type={props.type ?? "submit"}
      className={`${styles.action}${className ? ` ${className}` : ""}`}
    >
      {children}
    </button>
  );
}

export function AdminPaginationLinks({
  pathname,
  searchParams,
  pagination,
}: {
  pathname: string;
  searchParams: Record<string, string | undefined>;
  pagination: AdminPagination;
}) {
  if (pagination.totalPages <= 1) {
    return null;
  }

  const buildHref = (page: number) => {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(searchParams)) {
      if (value) {
        params.set(key, value);
      }
    }

    params.set("page", String(page));
    return `${pathname}?${params.toString()}`;
  };

  return (
    <nav className={styles.pagination} aria-label="Pagination">
      {pagination.page > 1 ? (
        <Link
          prefetch={false}
          href={buildHref(pagination.page - 1)}
          className={styles.secondary}
        >
          Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={styles.secondary}>
          Previous
        </span>
      )}
      <p>
        Page {pagination.page} of {pagination.totalPages}
      </p>
      {pagination.page < pagination.totalPages ? (
        <Link
          prefetch={false}
          href={buildHref(pagination.page + 1)}
          className={styles.secondary}
        >
          Next
        </Link>
      ) : (
        <span aria-disabled="true" className={styles.secondary}>
          Next
        </span>
      )}
    </nav>
  );
}

export function AdminMeter({
  value,
  alternate = false,
}: {
  value: number;
  alternate?: boolean;
}) {
  return (
    <div className={styles.meter} aria-hidden="true">
      <div
        style={{
          width: `${Math.min(1, Math.max(0, value)) * 100}%`,
          background: alternate ? "var(--color-bar-protein)" : "var(--color-accent)",
        }}
      />
    </div>
  );
}
