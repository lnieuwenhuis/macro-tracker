# Macro Tracker design review

These studies cover the web app at `c8fc775d` (3.6.0) plus a new public landing page. They use fictional data. They do not change the app, connect to the backend or grant access to any account. Only navigation and selected interactions are simulated.

## Open the comparison

From the repository root, run the following command with Node. It creates a new local HTML file and refuses to replace an existing file. Choose any unused output path.

```sh
node docs/design/pwa/build.mjs "Macro Tracker review.html"
```

Open the output in a browser. No server, dependency installation or network connection is needed. The viewer template requires the build step. Each concept from `landing/a.html` through `landing/f.html` also opens independently.

- Select a screen to see its two highest grades. Choose a concept by name to hold it steady across screens. Both panes follow internal navigation. Select **Top picks per screen** to return to the shortlist.
- Use the expand icon for the actual browser width. The device menu simulates portrait, landscape, tablet and desktop layouts. **Adjust** changes viewport size, corner clipping and safe insets. **1:1** shows the selected CSS size without scaling it to fit.
- Choose one heart per screen. **My picks** exports a text file. Selections stay in memory only while the file remains open.
- **Grades** shows all six directions. The author and the other model each score craft, clarity, speed, feature fidelity and responsive accessibility from 0 to 10. Add the two 50-point totals. Ties use the peer total, then the peer speed score, then A–F order. Treat small differences as a prompt to compare the screens. These are expert-style assessments by models, with no user study or measured task times.

**Compare peer favorites** in Grades opens the two highest scores from the other model alone for that screen. Peer speed breaks ties, followed by the combined ranking. This helps check how much the author’s own assessment influenced the shortlist.

## What to compare

| Area | Entry points in the app | Check during review |
| --- | --- | --- |
| Public landing | Proposed signed-out `/` | Try a sample day before signing in. Keep returning users on their own log. Private deep links and session recovery still use sign-in. |
| Sign-in and first use | `/login`, `/auth/callback`, `/onboarding` | Google sign-in, callback recovery, optional starter template, goals, weight and appearance. |
| Food log | `/` and its sheets | Selected date, eaten versus planned or skipped, daily report, quick picks, editable groups, templates, manual entry, search, scan, serving, photo clarification and recipe portions. |
| Library and planning | `/library`, `/recipes`, `/recipes/new`, `/recipes/[id]/edit`, `/planner` | Food reuse, ingredients, yield and per-portion values, save and apply day, shopping quantities. |
| Progress | `/progress` with goals and weight tabs | Target changes, calculator, units, body fat, logging, latest value versus trend and projection. `/goals` and `/weight` redirect here. |
| Summary | `/summary` | Rolling averages, historical records, adherence, macro trends and top foods. `/stats` redirects here. |
| Gym | `/gym` and its sheets | Once or weekly sessions, status changes, overlap, friend codes and invite controls. |
| Account | Profile sheet, `/settings/api`, `/docs/api` | Theme selection, sign-out, token scope, expiry and revocation, API v1 reference including Apple Health sync. |
| Moderation | `/admin`, `/admin/users`, `/admin/users/[userId]`, `/admin/barcodes`, `/admin/barcodes/[id]`, `/admin/barcodes/review` | Search and drill-down, role confirmation, nutrition edits, revision history and computed review signals. |
| Operations | `/admin/ai-benchmark`, `/admin/audit`, `/admin/audit/[id]` | Current versus candidate model and baseline reuse. Audit access and changing roles are owner-only. |

The 43 review screens include the new landing page and 42 views spanning 26 existing page files, including three redirects. They group related dialogs and do not enumerate every theme, validation message or transient state. The offline and first-day examples do not imply queued writes. Reviewer scores reflect the submitted designs before the final polish pass. Some comments describe issues addressed in that pass.

## Before implementation

- Choose a single navigation model and visual language. A winning view from a second concept can contribute its information hierarchy or controls without changing the shell mid-task.
- Keep the selected date and meal when crossing between the log, recipes and planner. Never count plans or skipped food as eaten. Distinguish an estimate, a preview and a saved entry.
- Test the installed app with real system insets, dynamic text, keyboard, screen reader and camera permissions. The simulator uses illustrative insets. It cannot certify hardware cutouts or accessibility. Allow zoom, respect reduced motion and reserve scroll space below sticky controls.
- Preserve the server's permission checks and existing confirmations. A failed save needs a retry path that retains input. An unavailable network must not produce an apparent success. When a view fails to load, offer retry and a route back to the log.
