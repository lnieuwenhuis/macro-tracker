import styles from "@/components/admin-pace.module.css";
import { listAdminAuditEvents } from "@macro-tracker/db";

import {
  AdminAuditEventCard,
  AdminNotice,
  AdminPaginationLinks,
  AdminSection,
} from "@/components/admin-ui";
import { requireOwnerUser } from "@/lib/auth";

type AdminAuditPageProps = {
  searchParams: Promise<{
    page?: string;
  }>;
};

export default async function AdminAuditPage({ searchParams }: AdminAuditPageProps) {
  const ownerUser = await requireOwnerUser();
  const params = await searchParams;
  const page = Number(params.page ?? "1");
  const audit = await listAdminAuditEvents(ownerUser.id, {
    page: Number.isFinite(page) ? page : 1,
    pageSize: 25,
  });

  return (
    <div className={styles.column}>
      <AdminSection
        title={`${audit.pagination.totalItems} events`}
        description="Owner-only record of privileged actions taken in the admin panel."
      >
        {audit.items.length === 0 ? (
          <AdminNotice>No events recorded yet.</AdminNotice>
        ) : null}
        <div>
          {audit.items.map((event) => (
            <AdminAuditEventCard key={event.id} event={event} layout="wide" />
          ))}
        </div>

        <AdminPaginationLinks
          pathname="/admin/audit"
          searchParams={{}}
          pagination={audit.pagination}
        />
      </AdminSection>
    </div>
  );
}
