import styles from "@/components/admin-pace.module.css";
import { listAdminBarcodeProducts } from "@macro-tracker/db";

import { AdminBarcodeFields } from "@/components/admin-form-field";
import {
  AdminBarcodeProductRow,
  AdminFilterInput,
  AdminFilterSelect,
  AdminFilterSubmitButton,
  AdminNotice,
  AdminPaginationLinks,
  AdminSection,
} from "@/components/admin-ui";
import { createAdminBarcodeProductAction } from "@/lib/admin-actions";
import { requireAdminUser } from "@/lib/auth";

type AdminBarcodesPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
    submitter?: string;
    page?: string;
    error?: string;
  }>;
};

export default async function AdminBarcodesPage({ searchParams }: AdminBarcodesPageProps) {
  const adminUser = await requireAdminUser();
  const params = await searchParams;
  const page = Number(params.page ?? "1");
  const q = params.q ?? "";
  const status = params.status ?? "all";
  const submitter = params.submitter ?? "";
  const result = await listAdminBarcodeProducts(adminUser.id, {
    q,
    status: status === "active" || status === "deleted" ? status : "all",
    submitter,
    page: Number.isFinite(page) ? page : 1,
  });

  return (
    <div className={styles.column}>
      {params.error ? <AdminNotice tone="error">{params.error}</AdminNotice> : null}

      <AdminSection
        title={`${result.pagination.totalItems} products`}
        action={
          <a href="#create-barcode" className={styles.pageLink}>
            Add product
          </a>
        }
      >
        <form className={styles.filters}>
          <AdminFilterInput
            type="search"
            name="q"
            placeholder="Search barcode, name, or brand"
            defaultValue={q}
          />
          <AdminFilterSelect
            aria-label="Filter by status"
            name="status"
            defaultValue={status}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="deleted">Deleted</option>
          </AdminFilterSelect>
          <AdminFilterInput
            type="search"
            name="submitter"
            placeholder="Filter by submitter email"
            defaultValue={submitter}
          />
          <AdminFilterSubmitButton />
        </form>

        <div className="mt-4">
          {result.items.length === 0 ? (
            <AdminNotice>No barcodes match these filters.</AdminNotice>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Barcode</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => (
                  <AdminBarcodeProductRow
                    key={item.id}
                    product={item}
                    detail="full"
                    timestamp="updated"
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        <AdminPaginationLinks
          pathname="/admin/barcodes"
          searchParams={{
            q: q || undefined,
            status: status !== "all" ? status : undefined,
            submitter: submitter || undefined,
          }}
          pagination={result.pagination}
        />
      </AdminSection>
      <div id="create-barcode">
        <AdminSection title="Create barcode record">
          <form action={createAdminBarcodeProductAction} className={styles.productForm}>
            <AdminBarcodeFields />
            <div>
              <button type="submit" className={styles.action}>
                Create barcode
              </button>
            </div>
          </form>
        </AdminSection>
      </div>
    </div>
  );
}
