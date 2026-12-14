import styles from "@/components/admin-pace.module.css";
import Link from "next/link";

import { listAdminUsers } from "@macro-tracker/db";

import {
  AdminFilterInput,
  AdminNotice,
  AdminFilterSelect,
  AdminFilterSubmitButton,
  AdminPaginationLinks,
  AdminRoleBadge,
  AdminSection,
  formatAdminTimestamp,
} from "@/components/admin-ui";
import { requireAdminUser } from "@/lib/auth";

type AdminUsersPageProps = {
  searchParams: Promise<{
    q?: string;
    role?: string;
    activity?: string;
    health?: string;
    page?: string;
  }>;
};

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  const adminUser = await requireAdminUser();
  const params = await searchParams;
  const page = Number(params.page ?? "1");
  const role = params.role ?? "all";
  const activity = params.activity ?? "all";
  const health = params.health ?? "all";
  const q = params.q ?? "";
  const result = await listAdminUsers(adminUser.id, {
    q,
    role: role === "user" || role === "admin" || role === "owner" ? role : "all",
    activity:
      activity === "active7" || activity === "inactive7" || activity === "inactive30"
        ? activity
        : "all",
    health:
      health === "onboarded_no_logs" ||
      health === "no_goals" ||
      health === "no_weight_entries" ||
      health === "heavy_barcode_submitters"
        ? health
        : "all",
    page: Number.isFinite(page) ? page : 1,
  });

  return (
    <div className={styles.column}>
      <AdminSection title={`${result.pagination.totalItems} users`}>
        <form className={styles.filters}>
          <AdminFilterInput
            type="search"
            name="q"
            placeholder="Search email or display name"
            defaultValue={q}
          />
          <AdminFilterSelect aria-label="Filter by role" name="role" defaultValue={role}>
            <option value="all">All roles</option>
            <option value="user">Users</option>
            <option value="admin">Admins</option>
            <option value="owner">Owners</option>
          </AdminFilterSelect>
          <AdminFilterSelect
            aria-label="Filter by activity"
            name="activity"
            defaultValue={activity}
          >
            <option value="all">All activity</option>
            <option value="active7">Active · 7 days</option>
            <option value="inactive7">Inactive · 7 days</option>
            <option value="inactive30">Inactive · 30 days</option>
          </AdminFilterSelect>
          <AdminFilterSelect
            aria-label="Filter by health"
            name="health"
            defaultValue={health}
          >
            <option value="all">All health signals</option>
            <option value="onboarded_no_logs">Onboarded, no logs</option>
            <option value="no_goals">No goals set</option>
            <option value="no_weight_entries">No weight entries</option>
            <option value="heavy_barcode_submitters">Heavy barcode submitters</option>
          </AdminFilterSelect>
          <AdminFilterSubmitButton />
        </form>

        <div className="mt-4">
          {result.items.length === 0 ? (
            <AdminNotice>No users match these filters.</AdminNotice>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Created</th>
                  <th>Last login</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <Link
                        prefetch={false}
                        href={`/admin/users/${user.id}`}
                        className="font-semibold text-[var(--color-ink)] underline-offset-4 hover:underline"
                      >
                        {user.email}
                      </Link>
                      {user.displayName ? (
                        <p className="mt-1 text-xs text-[var(--color-muted)]">
                          {user.displayName}
                        </p>
                      ) : null}
                    </td>
                    <td data-label="Role">
                      <AdminRoleBadge role={user.role} />
                    </td>
                    <td data-label="Created">{formatAdminTimestamp(user.createdAt)}</td>
                    <td data-label="Last login">
                      {formatAdminTimestamp(user.lastLoginAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <AdminPaginationLinks
          pathname="/admin/users"
          searchParams={{
            q: q || undefined,
            role: role !== "all" ? role : undefined,
            activity: activity !== "all" ? activity : undefined,
            health: health !== "all" ? health : undefined,
          }}
          pagination={result.pagination}
        />
      </AdminSection>
    </div>
  );
}
