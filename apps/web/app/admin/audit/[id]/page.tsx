import styles from "@/components/admin-pace.module.css";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getAdminAuditEventById } from "@macro-tracker/db";

import { AdminRoleBadge, AdminSection, formatAdminTimestamp } from "@/components/admin-ui";
import { requireOwnerUser } from "@/lib/auth";
import { isRouteUuid } from "@/lib/input-validation";

type AdminAuditDetailPageProps = {
  params: Promise<{ id: string }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function formatDetailValue(value: unknown) {
  if (value == null) {
    return "-";
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  return JSON.stringify(value, null, 2);
}

function buildDiffRows(before: Record<string, unknown>, after: Record<string, unknown>) {
  return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
    .sort()
    .map((key) => ({
      key,
      before: before[key],
      after: after[key],
    }))
    .filter(
      (row) => JSON.stringify(row.before ?? null) !== JSON.stringify(row.after ?? null),
    );
}

export default async function AdminAuditDetailPage({ params }: AdminAuditDetailPageProps) {
  const ownerUser = await requireOwnerUser();
  const { id } = await params;
  if (!isRouteUuid(id)) {
    notFound();
  }
  const event = await getAdminAuditEventById(ownerUser.id, id);

  if (!event) {
    notFound();
  }

  const before = isRecord(event.details.before) ? event.details.before : null;
  const after = isRecord(event.details.after) ? event.details.after : null;
  const diffRows = before && after ? buildDiffRows(before, after) : [];
  const detailRows = Object.entries(event.details).filter(
    ([key]) => !before || !after || (key !== "before" && key !== "after"),
  );

  return (
    <div className={styles.column}>
      <Link prefetch={false} href="/admin/audit" className={styles.pageLink}>
        Back to audit log
      </Link>

      <AdminSection
        title={event.action}
        description="Owner-only detail for a privileged admin action."
        action={<AdminRoleBadge role={event.actorRole} />}
      >
        <div className={styles.metricPanel}>
          {[
            ["Actor", event.actorEmail ?? "Unknown user"],
            ["Target", `${event.targetType} ${event.targetId}`],
            ["When", formatAdminTimestamp(event.createdAt)],
            ["Role", event.actorRole],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <p className={styles.caption}>{label}</p>
              <p className="mt-2 break-words text-sm font-semibold text-[var(--color-ink)]">
                {value}
              </p>
            </div>
          ))}
        </div>
      </AdminSection>

      {before && after ? (
        <AdminSection title="Changed fields">
          {diffRows.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">
              No changed fields were detected in this diff.
            </p>
          ) : (
            <div className="mt-4">
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Before</th>
                    <th>After</th>
                  </tr>
                </thead>
                <tbody>
                  {diffRows.map((row) => (
                    <tr key={row.key}>
                      <td className="py-3 pr-4 font-mono text-xs text-[var(--color-muted-strong)]">
                        {row.key}
                      </td>
                      <td className="whitespace-pre-wrap" data-label="Before">
                        {formatDetailValue(row.before)}
                      </td>
                      <td className="whitespace-pre-wrap font-semibold" data-label="After">
                        {formatDetailValue(row.after)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSection>
      ) : null}

      <AdminSection
        title="Details"
        description="Structured metadata captured with the audit event."
      >
        {detailRows.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">
            No additional details were recorded.
          </p>
        ) : (
          <div className="space-y-3">
            {detailRows.map(([key, value]) => (
              <div key={key} className={styles.rule}>
                <p className="font-mono text-xs font-semibold text-[var(--color-muted-strong)]">
                  {key}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[var(--color-ink)]">
                  {formatDetailValue(value)}
                </p>
              </div>
            ))}
          </div>
        )}
      </AdminSection>
    </div>
  );
}
