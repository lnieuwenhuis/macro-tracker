import styles from "@/components/admin-pace.module.css";
import Link from "next/link";

import {
  listAdminBarcodeReviewQueue,
  type AdminBarcodeReviewReason,
} from "@macro-tracker/db";

import {
  AdminMeter,
  AdminNotice,
  AdminPaginationLinks,
  AdminSection,
  formatAdminTimestamp,
} from "@/components/admin-ui";
import { requireAdminUser } from "@/lib/auth";

type AdminBarcodeReviewPageProps = {
  searchParams: Promise<{
    page?: string;
  }>;
};

const reasonLabels: Record<AdminBarcodeReviewReason, string> = {
  low_confidence: "Low confidence",
  missing_serving_size: "Missing serving size",
  recently_deleted: "Recently deleted",
  recently_restored: "Recently restored",
  duplicate_name: "Duplicate name",
  frequent_revisions: "Frequent revisions",
};

export default async function AdminBarcodeReviewPage({
  searchParams,
}: AdminBarcodeReviewPageProps) {
  const adminUser = await requireAdminUser();
  const params = await searchParams;
  const page = Number(params.page ?? "1");
  const queue = await listAdminBarcodeReviewQueue(adminUser.id, {
    page: Number.isFinite(page) ? page : 1,
    pageSize: 25,
  });

  return (
    <div className={styles.column}>
      <AdminSection title={`${queue.pagination.totalItems} flagged records`}>
        {queue.items.length === 0 ? (
          <AdminNotice>No barcode records currently match review rules.</AdminNotice>
        ) : (
          <div className="mt-4">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Reasons</th>
                  <th>Confidence</th>
                  <th>Revisions</th>
                  <th>Last signal</th>
                </tr>
              </thead>
              <tbody>
                {queue.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link
                        prefetch={false}
                        href={`/admin/barcodes/${item.id}`}
                        className="font-semibold text-[var(--color-ink)] underline-offset-4 hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">
                        {item.barcode}
                      </p>
                      {item.brand ? (
                        <p className="mt-1 text-xs text-[var(--color-muted)]">
                          {item.brand}
                        </p>
                      ) : null}
                    </td>
                    <td data-label="Reasons">
                      <div className="flex flex-wrap gap-1.5">
                        {item.reviewReasons.map((reason) => (
                          <span key={reason} className={styles.tag}>
                            {reasonLabels[reason]}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td data-label="Confidence">
                      {item.sourceConfidence != null ? (
                        <div>
                          {Math.round(item.sourceConfidence * 100)}%
                          <AdminMeter value={item.sourceConfidence} />
                        </div>
                      ) : (
                        "Unknown"
                      )}
                    </td>
                    <td data-label="Revisions">{item.revisionCount30Days} in 30 days</td>
                    <td data-label="Last signal">
                      {item.latestAuditAt
                        ? `${item.latestAuditAction ?? "audit"} - ${formatAdminTimestamp(
                            item.latestAuditAt,
                          )}`
                        : formatAdminTimestamp(item.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPaginationLinks
          pathname="/admin/barcodes/review"
          searchParams={{}}
          pagination={queue.pagination}
        />
      </AdminSection>
    </div>
  );
}
