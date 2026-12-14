import styles from "@/components/admin-pace.module.css";
import Link from "next/link";

import { getAdminDashboardData, isOwnerRole } from "@macro-tracker/db";

import {
  AdminAuditEventCard,
  AdminBarcodeProductRow,
  AdminNotice,
  AdminRoleBadge,
  AdminSection,
  AdminStatCard,
} from "@/components/admin-ui";
import { requireAdminUser } from "@/lib/auth";

export default async function AdminDashboardPage() {
  const adminUser = await requireAdminUser();
  const dashboard = await getAdminDashboardData(adminUser.id);

  return (
    <div className={styles.column}>
      <div className={styles.split}>
        <div className={styles.column}>
          <Link className={styles.queue} href="/admin/barcodes/review" prefetch={false}>
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              aria-hidden="true"
            >
              <path d="M2 9V3h6m16 0h6v6M2 23v6h6m16 0h6v-6M7 8v16m5-16v16m3-16v16m5-16v16m5-16v16" />
            </svg>
            <span>
              <strong>Review queue</strong>
              <small>Inspect flagged barcode records</small>
            </span>
          </Link>
          <AdminSection
            title="Accounts"
            action={
              <Link prefetch={false} href="/admin/users" className={styles.pageLink}>
                View users
              </Link>
            }
          >
            <p className={styles.total}>
              <strong>{dashboard.totalUsers}</strong> registered
            </p>
            <div className={styles.metricPanel}>
              <AdminStatCard
                label="Active"
                value={String(dashboard.activeUsersLast7Days)}
                sub="last 7 days"
              />
              <AdminStatCard
                label="New"
                value={String(dashboard.newUsersLast7Days)}
                sub="last 7 days"
              />
              <AdminStatCard label="Owners" value={String(dashboard.ownerCount)} />
              <AdminStatCard label="Admins" value={String(dashboard.adminCount)} />
            </div>
          </AdminSection>
        </div>
        <div className={styles.column}>
          <AdminSection title="User health">
            {dashboard.health.segments.map((segment) => (
              <Link
                prefetch={false}
                key={segment.id}
                href={segment.href}
                className={styles.segment}
              >
                {segment.label}
                <strong>{segment.count}</strong>
              </Link>
            ))}
          </AdminSection>
          <AdminSection title="Barcodes">
            <div className="grid grid-cols-2 gap-3">
              <AdminStatCard label="Active" value={String(dashboard.activeBarcodeCount)} />
              <AdminStatCard
                label="Deleted"
                value={String(dashboard.deletedBarcodeCount)}
                sub="can be restored"
              />
            </div>
          </AdminSection>
        </div>
      </div>
      <AdminSection
        title="Recent barcode additions"
        action={
          <Link prefetch={false} href="/admin/barcodes" className={styles.pageLink}>
            Manage barcodes
          </Link>
        }
      >
        {dashboard.recentBarcodeAdditions.length === 0 ? (
          <AdminNotice>No barcode products have been added yet.</AdminNotice>
        ) : (
          <div className="mt-4">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Barcode</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.recentBarcodeAdditions.map((item) => (
                  <AdminBarcodeProductRow key={item.id} product={item} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSection>

      <AdminSection
        title="Your access"
        action={
          <Link prefetch={false} href="/admin/ai-benchmark" className={styles.pageLink}>
            Compare photo models
          </Link>
        }
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <AdminRoleBadge role={adminUser.role} />
          <span>{adminUser.email}</span>
        </div>
        <p className={`${styles.muted} mt-2`}>
          Admins can inspect users and moderate barcodes. Only owners can change roles and
          read the audit log.
        </p>
      </AdminSection>

      {isOwnerRole(adminUser.role) ? (
        <AdminSection
          title="Recent audit events"
          action={
            <Link prefetch={false} href="/admin/audit" className={styles.pageLink}>
              View audit log
            </Link>
          }
        >
          {dashboard.recentAuditEvents.length === 0 ? (
            <AdminNotice>No audit events have been recorded yet.</AdminNotice>
          ) : (
            <div className="space-y-3">
              {dashboard.recentAuditEvents.map((event) => (
                <AdminAuditEventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </AdminSection>
      ) : null}
    </div>
  );
}
