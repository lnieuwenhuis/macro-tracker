import type { Metadata } from "next";
import Link from "next/link";
import { API_SCOPE_VALUES } from "@macro-tracker/db";

import styles from "@/components/account.module.css";
import { PaceBrand } from "@/components/pace-brand";
import { API_V1_ENDPOINTS, formatApiV1ScopeSummary } from "@/lib/api-v1-openapi";

import reference from "./reference.module.css";

export const metadata: Metadata = {
  title: "API Docs | Macro Tracker",
};

const endpointGroups = new Map([
  ["/me", "Account and goals"],
  ["/days/{date}", "Daily logs"],
  ["/foods/search", "Foods and barcodes"],
  ["/templates", "Templates"],
  ["/recipes", "Recipes"],
  ["/weight", "Weight and stats"],
  ["/sync/healthkit", "Apple Health sync"],
  ["/openapi.json", "OpenAPI"],
]);

export default function ApiDocsPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center">
          <PaceBrand />
        </Link>
        <Link href="/settings/api" prefetch={false} className={styles.link}>
          API access <span aria-hidden="true">→</span>
        </Link>
      </header>
      <div className={styles.title}>
        <span className={styles.caption}>Developer reference</span>
        <h1>Macro Tracker API v1</h1>
        <p>Read and update your own data with a personal access token.</p>
        <a href="#endpoints" className={styles.link}>Jump to endpoints <span aria-hidden="true">↓</span></a>
      </div>

      <div className={styles.columns}>
        <div className="space-y-8">
          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Authentication</h2>
            <p className={reference.copy}>
              Set <code>BASE_URL</code> to the site origin and <code>API_TOKEN</code> to your token.
              Send it as a bearer token with each request.
            </p>
            <pre className={reference.example}>
              <code>{`curl "$BASE_URL/api/v1/goals" \\
  -H "Authorization: Bearer $API_TOKEN"`}</code>
            </pre>
            <p className={reference.copy}>
              Responses contain <code>{"{ ok, data }"}</code> or <code>{"{ ok, error }"}</code>.
              Dates use <code>YYYY-MM-DD</code>.
            </p>
          </section>
          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Scopes</h2>
            <p className={reference.copy}>
              Each endpoint lists its required permissions. Choose only the scopes your integration needs.
            </p>
            <div className={styles.scopes}>
              {API_SCOPE_VALUES.map((scope) => <code key={scope}>{scope}</code>)}
            </div>
          </section>
        </div>
        <div className="space-y-8">
          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Example request</h2>
            <p className={reference.copy}>
              Add a meal entry with the <code>write:daily</code> scope.
            </p>
            <pre className={reference.example}>
              <code>{`curl -X POST "$BASE_URL/api/v1/days/2026-03-19/entries" \\
  -H "Authorization: Bearer $API_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "label": "Greek yogurt",
    "proteinG": 20,
    "carbsG": 8,
    "fatG": 0,
    "caloriesKcal": 118
  }'`}</code>
            </pre>
          </section>
          <section className={styles.block}>
            <h2 className={styles.sectionTitle}>Pagination and truncation</h2>
            <p className={reference.copy}>
              By default, template, recipe and weight-entry lists return an array of the newest
              5,000 rows. Add <code>limit</code> (1–1,000) or <code>cursor</code> to receive
              <code>{" { items, nextCursor }"}</code>. Pass <code>nextCursor</code> as the cursor
              for the next page.
            </p>
            <pre className={reference.example}>
              <code>{`curl "$BASE_URL/api/v1/templates?limit=1000" \\
  -H "Authorization: Bearer $API_TOKEN"`}</code>
            </pre>
            <p className={reference.copy}>
              Truncated lists include <code>x-result-limit</code>, <code>x-result-count</code> and
              <code> x-result-truncated</code> headers exposed to browsers via CORS. Stats charts
              keep the newest 1,000 rows and report truncation using <code>x-daily-totals-*</code>
              {" "}or <code>x-smoothed-weight-trend-*</code> headers.
            </p>
          </section>
        </div>
      </div>

      <section id="endpoints" className={reference.endpoints}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={styles.sectionTitle}>Endpoints</h2>
          <a className={styles.link} href="/api/v1/openapi.json">OpenAPI JSON <span aria-hidden="true">→</span></a>
        </div>
        <nav className={reference.groups} aria-label="Endpoint groups">
          {Array.from(endpointGroups, ([path, label]) => (
            <a key={path} href={`#group-${path}`}>{label}</a>
          ))}
        </nav>

        {API_V1_ENDPOINTS.map((endpoint) => (
          <div key={endpoint.path}>
            {endpointGroups.has(endpoint.path) ? (
              <h3 id={`group-${endpoint.path}`} className={reference.groupTitle}>
                {endpointGroups.get(endpoint.path)}
              </h3>
            ) : null}
            <dl>
              {endpoint.methods.map((method) => (
                <div key={method.method} className={reference.endpoint}>
                  <dt>
                    <span className={reference.method}>{method.method}</span>
                    <code>/api/v1{endpoint.path}</code>
                  </dt>
                  <dd>
                    <p>{method.summary}</p>
                    <p className={reference.scope}>
                      <span className="sr-only">Scopes </span>
                      {formatApiV1ScopeSummary(method)}
                    </p>
                    {method.notes ? (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                        {method.notes.map((note) => <li key={note}>{note}</li>)}
                      </ul>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </section>
    </main>
  );
}
