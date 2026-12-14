import styles from "@/components/admin-pace.module.css";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getAdminUserDetail, isOwnerRole } from "@macro-tracker/db";

import {
  AdminNotice,
  AdminRoleBadge,
  AdminSection,
  AdminStatCard,
  formatAdminTimestamp,
} from "@/components/admin-ui";
import { ConfirmSubmitButton } from "@/components/confirm-delete-button";
import { changeUserRoleAction } from "@/lib/admin-actions";
import { requireAdminUser } from "@/lib/auth";
import { isRouteUuid } from "@/lib/input-validation";
import { getTemplateMacroTotals } from "@/lib/template-macros";

type AdminUserDetailPageProps = {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{
    saved?: string;
    error?: string;
  }>;
};

function GoalValue({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.rule}>
      <p className={styles.caption}>{label}</p>
      <p className="mt-2 text-lg font-semibold text-[var(--color-ink)]">{value}</p>
    </div>
  );
}

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: AdminUserDetailPageProps) {
  const adminUser = await requireAdminUser();
  const [{ userId }, query] = await Promise.all([params, searchParams]);
  if (!isRouteUuid(userId)) {
    notFound();
  }
  const detail = await getAdminUserDetail(adminUser.id, userId);

  if (!detail) {
    notFound();
  }

  return (
    <div className={styles.column}>
      {query.saved === "role" ? (
        <AdminNotice tone="success">Role updated.</AdminNotice>
      ) : null}
      {query.error ? <AdminNotice tone="error">{query.error}</AdminNotice> : null}

      <AdminSection
        title={detail.user.displayName ?? detail.user.email}
        description={detail.user.displayName ? detail.user.email : undefined}
        action={<AdminRoleBadge role={detail.user.role} />}
      >
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <div>
              <div className="grid gap-x-4 grid-cols-2">
                <GoalValue
                  label="Created"
                  value={formatAdminTimestamp(detail.user.createdAt)}
                />
                <GoalValue
                  label="Last Login"
                  value={formatAdminTimestamp(detail.user.lastLoginAt)}
                />
                <GoalValue
                  label="Goal Calories"
                  value={
                    detail.goals.caloriesKcal != null
                      ? `${detail.goals.caloriesKcal} kcal`
                      : "Not set"
                  }
                />
                <GoalValue
                  label="Goal Weight"
                  value={
                    detail.user.goalWeightKg != null
                      ? `${detail.user.goalWeightKg} kg`
                      : "Not set"
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-md bg-[var(--color-surface)] p-4 sm:grid-cols-5">
              <AdminStatCard label="Meals" value={String(detail.counts.mealEntries)} />
              <AdminStatCard label="Weights" value={String(detail.counts.weightEntries)} />
              <AdminStatCard label="Recipes" value={String(detail.counts.recipes)} />
              <AdminStatCard label="Templates" value={String(detail.counts.templates)} />
              <AdminStatCard
                label="Barcodes"
                value={String(detail.counts.barcodeSubmissions)}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="pt-3">
              <h3 className="text-sm font-bold text-[var(--color-ink)]">Macro goals</h3>
              <div className={styles.goals}>
                <GoalValue
                  label="Protein"
                  value={
                    detail.goals.proteinG != null ? `${detail.goals.proteinG} g` : "Not set"
                  }
                />
                <GoalValue
                  label="Carbs"
                  value={
                    detail.goals.carbsG != null ? `${detail.goals.carbsG} g` : "Not set"
                  }
                />
                <GoalValue
                  label="Fat"
                  value={detail.goals.fatG != null ? `${detail.goals.fatG} g` : "Not set"}
                />
              </div>
            </div>

            {isOwnerRole(adminUser.role) ? (
              <div className={styles.rule}>
                <h3 className="text-sm font-bold text-[var(--color-ink)]">Role access</h3>
                <p className={styles.muted}>
                  Admins can inspect accounts and edit barcodes. Owners can also change
                  roles and read the audit log.
                </p>
                <form action={changeUserRoleAction} className="mt-4 grid gap-3">
                  <input type="hidden" name="userId" value={detail.user.id} />
                  <select
                    aria-label="New role"
                    name="role"
                    defaultValue={detail.user.role}
                    className={styles.control}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                    <option value="owner">Owner</option>
                  </select>
                  <ConfirmSubmitButton
                    confirmLabel="Tap again to change role"
                    className={styles.action}
                    armedClassName={styles.armed}
                  >
                    Update role
                  </ConfirmSubmitButton>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      </AdminSection>

      <div className={styles.split}>
        <AdminSection title="Recent meals">
          <div className="space-y-3">
            {detail.recentMeals.length === 0 ? (
              <p className={styles.muted}>No entries yet.</p>
            ) : null}
            {detail.recentMeals.map((meal) => (
              <div key={meal.id} className={styles.rule}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-[var(--color-ink)]">{meal.label}</p>
                  <span className="text-xs text-[var(--color-muted)]">{meal.date}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  {meal.proteinG}P / {meal.carbsG}C / {meal.fatG}F / {meal.caloriesKcal}{" "}
                  kcal
                </p>
              </div>
            ))}
          </div>
        </AdminSection>

        <AdminSection title="Recent weight entries">
          <div className="space-y-3">
            {detail.recentWeights.length === 0 ? (
              <p className={styles.muted}>No entries yet.</p>
            ) : null}
            {detail.recentWeights.map((entry) => (
              <div key={entry.id} className={styles.rule}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-[var(--color-ink)]">
                    {entry.weightKg} kg
                  </p>
                  <span className="text-xs text-[var(--color-muted)]">{entry.date}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Body fat: {entry.bodyFatPct != null ? `${entry.bodyFatPct}%` : "n/a"}
                </p>
              </div>
            ))}
          </div>
        </AdminSection>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <AdminSection title="Recent recipes">
          <div className="space-y-3">
            {detail.recentRecipes.length === 0 ? (
              <p className={styles.muted}>No entries yet.</p>
            ) : null}
            {detail.recentRecipes.map((recipe) => (
              <div key={recipe.id} className={styles.rule}>
                <p className="font-semibold text-[var(--color-ink)]">{recipe.label}</p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  {recipe.portions} portions, updated{" "}
                  {formatAdminTimestamp(recipe.updatedAt)}
                </p>
              </div>
            ))}
          </div>
        </AdminSection>

        <AdminSection title="Recent templates">
          <div className="space-y-3">
            {detail.recentTemplates.length === 0 ? (
              <p className={styles.muted}>No entries yet.</p>
            ) : null}
            {detail.recentTemplates.map((preset) => {
              const totals = getTemplateMacroTotals(preset.items);
              return (
                <div key={preset.id} className={styles.rule}>
                  <p className="font-semibold text-[var(--color-ink)]">{preset.label}</p>
                  <p className="mt-1 text-sm text-[var(--color-muted)]">
                    {totals.proteinG}P / {totals.carbsG}C / {totals.fatG}F /{" "}
                    {totals.caloriesKcal} kcal
                  </p>
                </div>
              );
            })}
          </div>
        </AdminSection>
      </div>

      <AdminSection title="Barcode submissions">
        <div className="space-y-3">
          {detail.recentBarcodeSubmissions.length === 0 ? (
            <p className={styles.muted}>No entries yet.</p>
          ) : null}
          {detail.recentBarcodeSubmissions.map((item) => (
            <div key={item.id} className={styles.rule}>
              <div className="flex items-center justify-between gap-3">
                <Link
                  prefetch={false}
                  href={`/admin/barcodes/${item.id}`}
                  className="inline-flex min-h-11 items-center font-semibold text-[var(--color-ink)] underline-offset-4 hover:underline"
                >
                  {item.name}
                </Link>
                <span
                  className={styles.tag}
                  data-status={item.deletedAt ? "deleted" : "active"}
                >
                  {item.deletedAt ? "deleted" : "active"}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">
                {item.barcode}
              </p>
            </div>
          ))}
        </div>
      </AdminSection>
    </div>
  );
}
